import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { EnrolmentTx } from '../enrolment-create/enrolment-create-helper';
import { membershipView } from '../enrolment-create/enrolment-create-helper';
import type {
  ChildConsentPolicy,
  ChildConsentPolicyService,
} from '../students/child-consent-policy.service';
import type { StudentSeatReservation } from '../students/student-seat-reservation.helper';
import {
  EXISTING_LEARNER_PREREQUISITE_KIND,
  type LearnerAction,
  type LearnerOnboardInput,
  learnerNumberConflict,
} from './learner-onboard.helper';

export interface OnboardCommitInput {
  tenantId: string;
  actorId: string;
  dto: LearnerOnboardInput;
  intentId: string;
  digest: string;
  calendarVersionId: string;
  existingLearnerId: string | null;
  action: LearnerAction;
  /** The consent decision taken for a CREATE (learnerConsentDecision); null on RECONCILE. */
  consent: LearnerConsentDecision | null;
}

/** The canonical student-sink gates the learner insert goes through. */
export interface OnboardWriteDeps {
  audit: Pick<AuditService, 'logAwait'>;
  consentPolicy: Pick<ChildConsentPolicyService, 'recordConsent'>;
  seats: Pick<StudentSeatReservation, 'hold'>;
}

export interface LearnerConsentDecision {
  policy: ChildConsentPolicy;
  age: number;
  isMinor: boolean;
}

/**
 * The tenant child-consent policy gate, exactly as StudentsMutationsService.create
 * applies it: the policy is read on the caller's transaction (INV-CONC-030) and
 * enforceAtCreation refuses a minor the policy does not cover. Onboarding collects no
 * guardian (minimum data, LB-06-F01 constraint 3), so a tenant that requires a
 * guardian or verifiable parental consent refuses a minor here.
 */
export async function learnerConsentDecision(
  consentPolicy: Pick<
    ChildConsentPolicyService,
    'getPolicy' | 'enforceAtCreation'
  >,
  tx: EnrolmentTx,
  tenantId: string,
  dto: LearnerOnboardInput,
): Promise<LearnerConsentDecision> {
  const policy = await consentPolicy.getPolicy(tenantId, tx);
  const { age, isMinor } = consentPolicy.enforceAtCreation(
    { date_of_birth: dto.date_of_birth },
    policy,
  );
  return { policy, age, isMinor };
}

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

/**
 * The commit effect of BP-LEARNER-ONBOARD-001, inside the caller's transaction:
 * create the learner (minimum data) or reuse the reconciled one, authorize the
 * EXISTING_LEARNER_RECORD prerequisite, create the membership exactly as
 * BP-ENROLMENT-CREATE-001 does, consume the prerequisite and write the audit fact on the
 * same transaction. Any failure rolls back every write.
 */
export async function commitOnboarding(
  tx: EnrolmentTx,
  deps: OnboardWriteDeps,
  input: OnboardCommitInput,
) {
  const { tenantId, actorId, dto } = input;
  const learnerId =
    input.existingLearnerId ?? (await createLearner(tx, deps, input));
  const prerequisite = await tx.enrolment_prerequisite_records.create({
    data: {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: learnerId,
      prerequisite_kind: EXISTING_LEARNER_PREREQUISITE_KIND,
      authorized_by: actorId,
    },
    select: { id: true },
  });
  const membership = await tx.enrolment_memberships.create({
    data: {
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: learnerId,
      cohort_version_id: dto.cohort_version_id,
      calendar_version_id: input.calendarVersionId,
      effective_from: day(dto.effective_from),
      status: 'active',
      prerequisite_record_id: prerequisite.id,
      intent_id: input.intentId,
      request_digest: input.digest,
      created_by: actorId,
    },
  });
  const consumed = await tx.enrolment_prerequisite_records.updateMany({
    where: {
      id: prerequisite.id,
      tenant_id: tenantId,
      organization_id: dto.organization_id,
      learner_id: learnerId,
      consumed_at: null,
    },
    data: { consumed_at: new Date(), consumed_by_membership_id: membership.id },
  });
  if (consumed.count !== 1) {
    throw new ConflictException({
      code: 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED',
      message: 'The prerequisite was consumed by a concurrent enrolment',
    });
  }
  // Audit carries ids and the decision only; no name, number or date of birth (INV-SEC-005).
  await deps.audit.logAwait(
    {
      tenantId,
      userId: actorId,
      action: 'CREATE',
      resourceType: 'LearnerOnboarding',
      resourceId: membership.id,
      schoolId: dto.organization_id,
      changes: { learner_action: input.action, learner_id: learnerId },
    },
    { tx },
  );
  return { learner_id: learnerId, membership: membershipView(membership) };
}

/**
 * The learner insert, through the same gates as StudentsMutationsService.create: a
 * tenant student seat held before the INSERT (feature 36 FR-002, under the tenant row
 * lock) and committed with the row in this transaction, then the legal-basis record
 * for a minor under an enabled consent policy. A rollback removes the hold with the row.
 */
async function createLearner(
  tx: EnrolmentTx,
  deps: OnboardWriteDeps,
  input: OnboardCommitInput,
): Promise<string> {
  const { tenantId, actorId, dto, consent } = input;
  const seat = await deps.seats.hold(tx, tenantId);
  const student = await insertLearner(tx, tenantId, dto);
  await seat.commit(student.id);
  if (consent && consent.policy.enabled && consent.isMinor) {
    await deps.consentPolicy.recordConsent(tx, {
      tenantId,
      studentId: student.id,
      policy: consent.policy,
      age: consent.age,
      recordedBy: actorId,
    });
  }
  return student.id;
}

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
        date_of_birth: day(dto.date_of_birth),
        gender: dto.gender,
        current_status: 'active',
        enrollment_date: day(dto.effective_from),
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
