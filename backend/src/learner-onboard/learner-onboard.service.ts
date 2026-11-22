import { ForbiddenException, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  grantSchools,
  type SchoolCapabilityGrant,
} from '../auth/role-grants/school-capability-grants.helper';
import {
  duplicateActiveEnrolment,
  loadCurrentCohort,
  loadPublishedPolicy,
  membershipView,
  prerequisiteNotConfigured,
} from '../enrolment-create/enrolment-create-helper';
import { mapConcurrentWriteError } from '../enrolment-create/enrolment-create.service';
import type { LearnerOnboardDto } from './dto/learner-onboard.dto';
import {
  EXISTING_LEARNER_PREREQUISITE_KIND,
  findByLearnerNumber,
  type LearnerOnboardInput,
  learnerNumberConflict,
  learnerNumberHeldElsewhere,
  onboardDigest,
  onboardIntentReused,
  prerequisiteKindNotConfigured,
  reconcileDecision,
} from './learner-onboard.helper';
import {
  commitOnboarding,
  learnerConsentDecision,
} from './learner-onboard-write.helper';
import { ChildConsentPolicyService } from '../students/child-consent-policy.service';
import { StudentSeatReservation } from '../students/student-seat-reservation.helper';
import { resolveStudentDateOfBirth } from '../students/student-creation-calendar-date.helper';

/**
 * BP-LEARNER-ONBOARD-001: single-record learner onboarding (LB-06-F01 Path 1,
 * OWNER_DECISIONS_2026-10-07.md:713). The school administrator (the only holder of the
 * capability, first-school-role.catalogue.ts) creates or reconciles one learner by the
 * school learner number and enrols them through the BP-ENROLMENT-CREATE-001 rules.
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
    // The student create/PATCH rule (INV-TIME-001): never later than the tenant's day.
    await resolveStudentDateOfBirth(this.prisma, tenantId, body.date_of_birth);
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
          const replay = await tx.enrolment_memberships.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              intent_id: dto.intent_id,
            },
          });
          if (replay) {
            if (replay.request_digest !== digest) throw onboardIntentReused();
            return {
              mode: dto.mode,
              outcome: 'REPLAYED' as const,
              learner_id: replay.learner_id,
              membership: membershipView(replay),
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
        const cohort = await loadCurrentCohort(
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
        const action = reconcileDecision(stored, dto);
        // A new learner passes the tenant child-consent policy like any student create.
        const consent =
          action === 'CREATE'
            ? await learnerConsentDecision(
                this.consentPolicy,
                tx,
                tenantId,
                dto,
              )
            : null;
        if (stored) {
          const active = await tx.enrolment_memberships.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              learner_id: stored.id,
              cohort_version_id: dto.cohort_version_id,
              status: 'active',
            },
            select: { id: true },
          });
          if (active) throw duplicateActiveEnrolment();
        }

        if (dto.mode === 'validate' || !dto.intent_id) {
          return {
            mode: dto.mode,
            outcome: 'VALID' as const,
            learner_action: action,
            learner_id: stored?.id ?? null,
          };
        }
        try {
          const deps = {
            audit: this.audit,
            consentPolicy: this.consentPolicy,
            seats: this.seats,
          };
          const committed = await commitOnboarding(tx, deps, {
            tenantId,
            actorId,
            dto,
            intentId: dto.intent_id,
            digest,
            calendarVersionId: cohort.calendar_version_id,
            existingLearnerId: stored?.id ?? null,
            action,
            consent,
          });
          return {
            mode: dto.mode,
            outcome:
              action === 'CREATE'
                ? ('CREATED' as const)
                : ('RECONCILED' as const),
            learner_action: action,
            ...committed,
          };
        } catch (error) {
          throw mapConcurrentWriteError(error);
        }
      },
    );
  }
}
