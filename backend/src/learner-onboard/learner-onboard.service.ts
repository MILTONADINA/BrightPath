import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  grantSchools,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  loadCurrentCohort,
  loadPublishedPolicy,
  prerequisiteNotConfigured,
} from '../enrolment-create/enrolment-create-helper';
import { mapConcurrentWriteError } from '../enrolment-create/enrolment-create.service';
import type { LearnerOnboardDto } from './dto/learner-onboard.dto';
import {
  assertNumberAvailable,
  EXISTING_LEARNER_PREREQUISITE_KIND,
  findByLearnerNumber,
  findOnboardReplay,
  type LearnerOnboardInput,
  learnerNumberConflict,
  learnerNumberHeldElsewhere,
  onboardDigest,
  prerequisiteKindNotConfigured,
} from './learner-onboard.helper';
import {
  assertLearnerConsentApplies,
  commitOnboarding,
} from './learner-onboard-write.helper';
import { ChildConsentPolicyService } from '../students/child-consent-policy.service';
import { StudentSeatReservation } from '../students/student-seat-reservation.helper';

/**
 * BP-LEARNER-ONBOARD-001: single-record learner onboarding (LB-06-F01 Path 1,
 * OWNER_DECISIONS_2026-10-07.md:713). The school administrator (the only holder of the
 * capability, first-school-role.catalogue.ts) creates one learner record with minimum
 * data. The school learner number is the unique key: a duplicate at this school is a
 * typed conflict (PROFILE-R2 Q12). Onboarding creates no membership (PRODUCT_SPEC.md:1036).
 * `validate` runs every check with no write; `commit` runs the same checks and the effect
 * in one transaction under a lock on the learner number, idempotent by intent_id.
 * Every query carries tenant_id and the school (service_role bypasses RLS).
 */
@Injectable()
export class LearnerOnboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly consentPolicy: ChildConsentPolicyService,
    private readonly seats: StudentSeatReservation,
  ) {}

  async onboard(
    tenantId: string,
    actorId: string,
    grants: readonly SchoolCapabilityGrant[],
    organizationId: string,
    body: LearnerOnboardDto,
  ) {
    // Defence in depth behind SchoolCapabilityGuard: the school must be a granted leaf.
    if (!grantSchools(grants).includes(organizationId)) {
      throw new ForbiddenException(
        'The capability for this operation is not granted at that school.',
      );
    }
    const dto: LearnerOnboardInput = {
      ...body,
      organization_id: organizationId,
    };
    const digest = onboardDigest(dto);
    return withNaturalKeyLock(
      this.prisma,
      'learner-onboard',
      [tenantId, dto.learner_number.trim()],
      async (tx) => {
        if (dto.mode === 'commit' && dto.intent_id) {
          const replay = await findOnboardReplay(
            tx,
            tenantId,
            dto.organization_id,
            dto.intent_id,
            digest,
          );
          if (replay) {
            return {
              mode: dto.mode,
              outcome: 'REPLAYED' as const,
              learner_id: replay.learner_id,
            };
          }
        }

        const policy = await loadPublishedPolicy(
          tx,
          tenantId,
          dto.organization_id,
        );
        if (!policy) throw prerequisiteNotConfigured();
        if (
          !policy.prerequisiteKinds.includes(EXISTING_LEARNER_PREREQUISITE_KIND)
        ) {
          throw prerequisiteKindNotConfigured();
        }
        await loadCurrentCohort(
          tx,
          tenantId,
          dto.organization_id,
          dto.cohort_version_id,
        );
        const stored = await findByLearnerNumber(
          tx,
          tenantId,
          dto.organization_id,
          dto.learner_number,
        );
        if (
          !stored &&
          (await learnerNumberHeldElsewhere(
            tx,
            tenantId,
            dto.organization_id,
            dto.learner_number,
          ))
        ) {
          throw learnerNumberConflict();
        }
        assertNumberAvailable(stored, dto.organization_id);
        await assertLearnerConsentApplies(this.consentPolicy, tx, tenantId);

        if (dto.mode === 'validate' || !dto.intent_id) {
          return {
            mode: dto.mode,
            outcome: 'VALID' as const,
            learner_action: 'CREATE' as const,
            learner_id: null,
          };
        }
        try {
          const committed = await commitOnboarding(
            tx,
            { audit: this.audit, seats: this.seats },
            {
              tenantId,
              actorId,
              dto,
              intentId: dto.intent_id,
              digest,
            },
          );
          return {
            mode: dto.mode,
            outcome: 'CREATED' as const,
            learner_action: 'CREATE' as const,
            ...committed,
          };
        } catch (error) {
          throw mapConcurrentWriteError(error);
        }
      },
    );
  }
}
