import { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { EnrolmentTx } from '../enrolment-create/enrolment-create-helper';
import type { ChildConsentPolicyService } from '../students/child-consent-policy.service';
import type { StudentSeatReservation } from '../students/student-seat-reservation.helper';
import {
  consentAgeUnknown,
  type LearnerOnboardInput,
  learnerNumberConflict,
} from './learner-onboard.helper';

export interface OnboardCommitInput {
  tenantId: string;
  actorId: string;
  dto: LearnerOnboardInput;
  intentId: string;
  digest: string;
}

/** The canonical student-sink gates the learner insert goes through. */
export interface OnboardWriteDeps {
  audit: Pick<AuditService, 'logAwait'>;
  seats: Pick<StudentSeatReservation, 'hold'>;
}

/**
 * The tenant child-consent policy gate for a new learner. Onboarding records no date of
 * birth (PROFILE-R2 Q27), so an enabled policy cannot be applied: minor status is unknown
 * and a minor would otherwise pass unchecked (a missing date reads as an adult). A tenant
 * that has not enabled the policy is unaffected, and no legal-basis record is written.
 */
export async function assertLearnerConsentApplies(
  consentPolicy: Pick<ChildConsentPolicyService, 'getPolicy'>,
  tx: EnrolmentTx,
  tenantId: string,
): Promise<void> {
  const policy = await consentPolicy.getPolicy(tenantId, tx);
  if (policy.enabled) throw consentAgeUnknown();
}

/**
 * The commit effect of BP-LEARNER-ONBOARD-001, inside the caller's transaction: create the
 * learner (minimum data), record the learner-keyed replay record and write the audit fact.
 * It creates no membership, prerequisite, guardian, payer, file, login or history.
 * Any failure rolls back every write.
 */
export async function commitOnboarding(
  tx: EnrolmentTx,
  deps: OnboardWriteDeps,
  input: OnboardCommitInput,
) {
  const { tenantId, actorId, dto } = input;
  const learnerId = await createLearner(tx, deps, input);
  await tx.learner_onboard_intents.create({
    data: {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: learnerId,
      intent_id: input.intentId,
      request_digest: input.digest,
      created_by: actorId,
    },
  });
  // Audit carries ids and the decision only; no name, number or date (INV-SEC-005).
  await deps.audit.logAwait(
    {
      tenantId,
      userId: actorId,
      action: 'CREATE',
      resourceType: 'LearnerOnboarding',
      resourceId: learnerId,
      schoolId: dto.organization_id,
      changes: { learner_action: 'CREATE', learner_id: learnerId },
    },
    { tx },
  );
  return { learner_id: learnerId };
}

/**
 * The learner insert, through the seat gate of StudentsMutationsService.create: a tenant
 * student seat held before the INSERT (feature 36 FR-002, under the tenant row lock) and
 * committed with the row in this transaction. A rollback removes the hold with the row.
 */
async function createLearner(
  tx: EnrolmentTx,
  deps: OnboardWriteDeps,
  input: OnboardCommitInput,
): Promise<string> {
  const { tenantId, dto } = input;
  const seat = await deps.seats.hold(tx, tenantId);
  const student = await insertLearner(tx, tenantId, dto);
  await seat.commit(student.id);
  return student.id;
}

/**
 * Minimum data only: no date of birth, sex or enrolment date is written (PROFILE-R2 Q27
 * and Q25). A NULL means "not recorded", never a fabricated value.
 */
async function insertLearner(
  tx: EnrolmentTx,
  tenantId: string,
  dto: LearnerOnboardInput,
) {
  try {
    return await tx.students.create({
      data: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        admission_number: dto.learner_number.trim(),
        first_name: dto.first_name.trim(),
        middle_name: dto.middle_name?.trim() || null,
        last_name: dto.last_name.trim(),
        current_status: 'active',
      },
      select: { id: true },
    });
  } catch (error) {
    // The number is unique per tenant: a sibling school's or a concurrent record holds it.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw learnerNumberConflict();
    }
    throw error;
  }
}
