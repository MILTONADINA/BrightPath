import {
  BadRequestException,
  Inject,
  Injectable,
  forwardRef,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveCreateOrganizationId } from '../students/student-create-organization.helper';
import { runEnrollmentSerializableTransaction } from './enrollment-serializable-transaction';
import { CreateMembershipBatchDto } from './dto/membership-batch.dto';
import {
  checkMembershipBatchWithinBatch,
  chunkMembershipRows,
  MEMBERSHIP_BATCH_CHUNK_SIZE,
  prepareMembershipRows,
  summarizeMembershipBatch,
  type MembershipBatchOutcome,
  type MembershipBatchResult,
} from './enrollment-membership-batch-plan.helper';
import { writeMembershipChunk } from './enrollment-membership-batch-write.helper';

/**
 * BP-ENROLMENT-CREATE-001 batch (K14 third row; FR-010, LB-06-F01). Each item is
 * one membership, decided by the same rules as the single create path. The whole
 * request is validated first: a malformed row or a repeated intent writes
 * nothing. Then the items commit in bounded chunks, each its own Serializable
 * transaction. Every item gets its own outcome, so an interrupted batch resumes
 * by resending the same intent ids. The caller's school bounds every read.
 */
@Injectable()
export class EnrollmentsMembershipBatchService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly audit: AuditService,
  ) {}

  async create(
    dto: CreateMembershipBatchDto,
    userId: string,
  ): Promise<MembershipBatchResult> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true, organization_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) {
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'Tenant ID is required to enrol learners',
      );
    }
    const organizationId = await resolveCreateOrganizationId(
      this.prisma,
      tenantId,
      userId,
      profile?.organization_id ?? null,
    );
    if (!organizationId) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Caller school is required to enrol learners',
      );
    }

    const errors = checkMembershipBatchWithinBatch(dto.memberships);
    if (errors.length > 0) {
      throw new BadRequestException({
        message: 'Membership batch rejected: no memberships were created',
        errors,
      });
    }

    const enrollmentDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    const prepared = prepareMembershipRows(dto.memberships);
    const outcomes: MembershipBatchOutcome[] = [];
    for (const chunk of chunkMembershipRows(
      prepared,
      MEMBERSHIP_BATCH_CHUNK_SIZE,
    )) {
      const committed = await runEnrollmentSerializableTransaction(
        this.prisma,
        (tx) =>
          writeMembershipChunk(tx, this.audit, {
            items: chunk,
            tenantId,
            organizationId,
            userId,
            enrollmentDate,
          }),
      );
      outcomes.push(...committed);
    }
    return summarizeMembershipBatch(outcomes);
  }
}
