import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CreateLearnerOnboardingBatchDto } from './dto/learner-batch.dto';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { resolveCreateOrganizationId } from './student-create-organization.helper';
import { runStudentSerializableTransaction } from './student-transaction.helper';
import {
  checkLearnerBatchWithinBatch,
  rejectLearnerBatch,
  resolveLearnerBatchDates,
  type LearnerBatchRowError,
} from './learner-batch-row-check.helper';
import {
  chunkLearnerRows,
  checkLearnerConsent,
  LEARNER_ONBOARDING_CHUNK_SIZE,
  prepareLearnerRows,
  summarizeLearnerOnboarding,
  type LearnerOnboardingBatchResult,
} from './learner-batch-plan.helper';
import {
  writeLearnerOnboardingChunk,
  type LearnerOnboardingOutcome,
} from './learner-batch-write.helper';

export type { LearnerOnboardingBatchResult } from './learner-batch-plan.helper';

/**
 * BP-LEARNER-ONBOARD-BATCH-001 (K14 ruling: learner-only; membership is
 * BP-ENROLMENT-CREATE-001). Validate the whole batch first: any malformed row,
 * duplicate intent or admission number in the request, or consent refusal
 * writes nothing. Then commit in bounded chunks, each its own Serializable
 * transaction. Every item gets its own outcome (created, already_recorded or
 * refused), so an interrupted batch is resumed by resending the same intents.
 * Scope: the caller's school comes from the authorising role rows (ADR-006).
 */
@Injectable()
export class StudentsLearnerBatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly consentPolicy: ChildConsentPolicyService,
  ) {}

  async create(
    dto: CreateLearnerOnboardingBatchDto,
    userId: string,
  ): Promise<LearnerOnboardingBatchResult> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true, organization_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) {
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'Tenant ID is required to create learners',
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
        'Caller school is required to create learners',
      );
    }

    const enrollmentDay = await resolveTenantLocalDate(this.prisma, tenantId);
    const { dates, errors: dateErrors } = await resolveLearnerBatchDates(
      this.prisma,
      tenantId,
      dto.learners,
      enrollmentDay,
    );
    const policy = await this.consentPolicy.getPolicy(tenantId);
    const preErrors: LearnerBatchRowError[] = [
      ...checkLearnerBatchWithinBatch(dto.learners),
      ...dateErrors,
      ...checkLearnerConsent(dto.learners, policy, this.consentPolicy),
    ];
    if (preErrors.length > 0) rejectLearnerBatch(preErrors);

    const prepared = prepareLearnerRows(dto.learners, dates);
    const outcomes: LearnerOnboardingOutcome[] = [];
    for (const chunk of chunkLearnerRows(
      prepared,
      LEARNER_ONBOARDING_CHUNK_SIZE,
    )) {
      const committed = await runStudentSerializableTransaction(
        this.prisma,
        (tx) =>
          writeLearnerOnboardingChunk(tx, this.audit, {
            items: chunk,
            tenantId,
            organizationId,
            userId,
          }),
      );
      outcomes.push(...committed);
    }
    return summarizeLearnerOnboarding(outcomes);
  }
}
