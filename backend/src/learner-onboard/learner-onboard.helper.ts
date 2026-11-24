import { ConflictException } from '@nestjs/common';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import type { EnrolmentTx } from '../enrolment-create/enrolment-create-helper';
import type { LearnerOnboardDto } from './dto/learner-onboard.dto';

/**
 * BP-LEARNER-ONBOARD-001 (LB-06-F01 Path 1, OWNER_DECISIONS_2026-10-07.md:713).
 *
 * The per-item effect "creates or reconciles the learner record and then the membership
 * through BP-ENROLMENT-CREATE-001, whose prerequisite is defined as 'an accepted offer, or
 * an existing learner record of this school whose status permits a membership in the
 * period'". The onboarding prerequisite kind below is that second branch; the school's
 * published enrolment-prerequisite policy must name it (no policy value is invented, LB-07).
 */
export const EXISTING_LEARNER_PREREQUISITE_KIND = 'EXISTING_LEARNER_RECORD';

/** The only learner status that permits a membership in the period. */
export const ENROLLABLE_LEARNER_STATUS = 'active';

/**
 * Every (delegate, method) the onboarding commit may write: the learner, the legal-basis
 * record the student sink writes for a minor under an enabled tenant consent policy, the
 * prerequisite it authorizes and consumes, the membership, and the audit fact (the seat
 * is held and committed through QuotaReservationService, as StudentsMutationsService.create
 * does). No guardian, payer, invoice, placement, email, marketing consent or role write
 * exists (LB-06-F01 constraint 3; BP-ENROLMENT-CREATE-001 FR-022).
 */
export const LEARNER_ONBOARD_WRITE_SURFACE: ReadonlyArray<
  readonly [delegate: string, method: string]
> = Object.freeze([
  ['students', 'create'],
  ['parental_consents', 'create'],
  ['enrolment_prerequisite_records', 'create'],
  ['enrolment_prerequisite_records', 'updateMany'],
  ['enrolment_memberships', 'create'],
  ['audit_logs', 'create'],
] as const);

export type LearnerAction = 'CREATE' | 'RECONCILE';

/**
 * The body plus the school taken from the route path (never the body, feature 53 FR-004):
 * every helper below predicates on this server-bound organization_id.
 */
export type LearnerOnboardInput = LearnerOnboardDto & {
  organization_id: string;
};

function refusal(code: string, message: string) {
  return new ConflictException({ code, message });
}

/** The learner number belongs to a different learner, or to a record outside this school. */
export function learnerNumberConflict() {
  return refusal(
    'LEARNER_ONBOARD_NUMBER_CONFLICT',
    'This school learner number is already recorded for a different learner; nothing was merged',
  );
}

export function learnerNotEnrollable() {
  return refusal(
    'LEARNER_ONBOARD_STATUS_NOT_ENROLLABLE',
    'The learner record status does not permit a membership in this period',
  );
}

export function onboardIntentReused() {
  return refusal(
    'LEARNER_ONBOARD_INTENT_REUSED',
    'intent_id was already used for a different onboarding request',
  );
}

export function prerequisiteKindNotConfigured() {
  return refusal(
    'ENROLMENT_PREREQUISITE_KIND_NOT_CONFIGURED',
    `The school published enrolment policy does not name ${EXISTING_LEARNER_PREREQUISITE_KIND}`,
  );
}

/** Effect-defining content of a commit; replays compare it before returning. */
export function onboardDigest(dto: LearnerOnboardInput): string {
  return idempotencyFingerprint('learner-onboard-commit', {
    organization_id: dto.organization_id,
    learner_number: dto.learner_number.trim(),
    first_name: normalizeName(dto.first_name),
    middle_name: normalizeName(dto.middle_name),
    last_name: normalizeName(dto.last_name),
    date_of_birth: dto.date_of_birth,
    gender: dto.gender,
    cohort_version_id: dto.cohort_version_id,
    effective_from: dto.effective_from,
  });
}

export function normalizeName(value: string | null | undefined): string {
  return (value ?? '').normalize('NFC').trim().toLocaleLowerCase('en');
}

interface StoredLearner {
  id: string;
  organization_id: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  // FR-006: a learner created from the roster batch may carry neither.
  date_of_birth: Date | null;
  gender: string | null;
  current_status: string;
  deleted_at: Date | null;
}

/**
 * Reconcile decision for a learner number (the unique key, LB-06-F01 constraint 2).
 * No record: CREATE. A live record of this school with the same name, date of birth and
 * gender: RECONCILE (nothing is overwritten). Anything else refuses without echoing the
 * stored values: another school's or a deleted record, or a different person under the
 * same number. A name match under a different number is never consulted, so it can
 * never merge.
 */
export function reconcileDecision(
  stored: StoredLearner | null,
  dto: LearnerOnboardInput,
): LearnerAction {
  if (!stored) return 'CREATE';
  if (stored.organization_id !== dto.organization_id || stored.deleted_at) {
    throw learnerNumberConflict();
  }
  const same =
    normalizeName(stored.first_name) === normalizeName(dto.first_name) &&
    normalizeName(stored.middle_name) === normalizeName(dto.middle_name) &&
    normalizeName(stored.last_name) === normalizeName(dto.last_name) &&
    stored.date_of_birth?.toISOString().slice(0, 10) === dto.date_of_birth &&
    stored.gender === dto.gender;
  if (!same) throw learnerNumberConflict();
  if (stored.current_status !== ENROLLABLE_LEARNER_STATUS) {
    throw learnerNotEnrollable();
  }
  return 'RECONCILE';
}

/**
 * The learner with this number at this school (tenant AND school predicates; service_role
 * bypasses RLS). The number is unique per tenant (students @@unique(tenant_id,
 * admission_number)), so a record of a sibling school is not read here: the create then
 * hits the unique key and refuses as LEARNER_ONBOARD_NUMBER_CONFLICT without disclosing it.
 */
export function findByLearnerNumber(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  learnerNumber: string,
) {
  return tx.students.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      admission_number: learnerNumber.trim(),
    },
    select: {
      id: true,
      organization_id: true,
      first_name: true,
      middle_name: true,
      last_name: true,
      date_of_birth: true,
      gender: true,
      current_status: true,
      deleted_at: true,
    },
  });
}

/**
 * Uniqueness probe for the validation pass: is this learner number already held by a
 * record of ANOTHER school of the tenant? Existence only (no field is selected beyond
 * the id, nothing is echoed); the explicit school predicate excludes this school.
 */
export async function learnerNumberHeldElsewhere(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  learnerNumber: string,
): Promise<boolean> {
  const row = await tx.students.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: { not: organizationId },
      admission_number: learnerNumber.trim(),
    },
    select: { id: true },
  });
  return row !== null;
}
