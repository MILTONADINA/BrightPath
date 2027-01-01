import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { runEnrollmentSerializableTransaction } from '../enrollments/enrollment-serializable-transaction';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { enrolmentGrantScope } from './enrolment-grant-scope.helper';
import {
  assertEnrolmentWriteAuthority,
  provenRolledBack,
} from '../enrolment-read/section-link-authority.helper';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import {
  createEnrolmentInTransaction,
  replayedMembership,
} from './enrolment-create-transaction.helper';
export { mapConcurrentWriteError } from './enrolment-create-transaction.helper';

/**
 * Creates one learner-school-period-cohort membership (BP-ENROLMENT-CREATE-001).
 *
 * Every step runs in one transaction under an intent-scoped lock: the replay
 * check, the prerequisite-policy gate, the authorized prerequisite, the
 * duplicate check, the membership insert and the prerequisite consumption. The
 * database also enforces one membership per prerequisite, one active membership
 * per learner and cohort version, and append-only rows, so a lost response or a
 * race yields the same membership or a typed refusal.
 */
@Injectable()
export class EnrolmentCreateService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    tenantId: string,
    actorId: string,
    dto: CreateEnrolmentMembershipDto,
    sessionId: string | null,
  ) {
    // Every refusal here is raised before the commit: the key is freed.
    return this.place(tenantId, actorId, dto, sessionId).catch(
      provenRolledBack,
    );
  }

  private async place(
    tenantId: string,
    actorId: string,
    dto: CreateEnrolmentMembershipDto,
    sessionId: string | null,
  ) {
    const scope = await enrolmentGrantScope(this.prisma, tenantId, actorId);
    assertScopeCoversOrganization(
      scope,
      dto.organization_id,
      'the enrolment school',
    );

    try {
      // FR-023: SERIALIZABLE, so a racing legacy write is aborted and retried.
      return await runEnrollmentSerializableTransaction(
        this.prisma,
        async (tx) => {
          const intent = `enrolment-membership-create:${JSON.stringify([tenantId, dto.intent_id])}`;
          await tx.$executeRaw(
            Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${intent}, 0))`,
          );
          await assertEnrolmentWriteAuthority(
            tx,
            { tenantId, actorId, sessionId },
            dto.organization_id,
            'the enrolment school',
          );
          // The replay read stays in this class: the membership's wire fields are
          // traced from the service that returns them (INV-VERIFY-078).
          const replay = await tx.enrolment_memberships.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              intent_id: dto.intent_id,
            },
          });
          return createEnrolmentInTransaction(tx, tenantId, actorId, dto, {
            replay,
          });
        },
      );
    } catch (error) {
      if (!(error instanceof ConflictException)) throw error;
      // A lost race may be this very intent: the winner's result is returned.
      const winner = await this.prisma.enrolment_memberships.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: dto.organization_id,
          intent_id: dto.intent_id,
        },
      });
      if (!winner) throw error;
      return replayedMembership(winner, dto);
    }
  }
}
