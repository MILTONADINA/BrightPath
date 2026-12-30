import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { enrolmentGrantScope } from './enrolment-grant-scope.helper';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import { createEnrolmentInTransaction } from './enrolment-create-transaction.helper';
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
  ) {
    const scope = await enrolmentGrantScope(this.prisma, tenantId, actorId);
    assertScopeCoversOrganization(
      scope,
      dto.organization_id,
      'the enrolment school',
    );

    return withNaturalKeyLock(
      this.prisma,
      'enrolment-membership-create',
      [tenantId, dto.intent_id],
      async (tx) => {
        // The replay read stays in this class: the membership's wire fields are
        // traced from the service that returns them (INV-VERIFY-078).
        const replay = await tx.enrolment_memberships.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        return createEnrolmentInTransaction(tx, tenantId, actorId, dto, {
          replay,
        });
      },
    );
  }
}
