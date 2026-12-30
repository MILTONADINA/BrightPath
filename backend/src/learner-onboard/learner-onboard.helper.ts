import { ConflictException } from '@nestjs/common';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import type { EnrolmentTx } from '../enrolment-create/enrolment-create-helper';
import type { LearnerOnboardDto } from './dto/learner-onboard.dto';

/**
 * BP-LEARNER-ONBOARD-001 (LB-06-F01 Path 1, OWNER_DECISIONS_2026-10-07.md:713).
 *
 * The per-item effect creates one learner record and nothing else (PRODUCT_SPEC.md:1036:
 * "after success the learner has no membership until BP-ENROLMENT-CREATE-001 creates
 * one"). The school's published enrolment-prerequisite policy must still name the
 * onboarding prerequisite kind below (no policy value is invented, LB-07).
 */
export const EXISTING_LEARNER_PREREQUISITE_KIND = 'EXISTING_LEARNER_RECORD';

/**
 * Every (delegate, method) the onboarding commit may write: the learner, the replay
 * record keyed by the learner and the intent (PROFILE-R2 Q26), and the audit fact. The
 * seat is held and committed through QuotaReservationService, as
 * StudentsMutationsService.create does. No membership, prerequisite, guardian, payer,
 * file, login, history, invoice, placement, email, marketing consent or role write
 * exists (PRODUCT_SPEC.md:1036; LB-06-F01 constraint 3; BP-ENROLMENT-CREATE-001 FR-022).
 */
export const LEARNER_ONBOARD_WRITE_SURFACE: ReadonlyArray<
  readonly [delegate: string, method: string]
> = Object.freeze([
  ['students', 'create'],
  ['learner_onboard_intents', 'create'],
  ['audit_logs', 'create'],
] as const);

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

/**
 * PROFILE-R2 Q12: a single entry under a school learner number that this school already
 * holds is a typed conflict. Nothing is merged, updated or created.
 */
export function learnerNumberDuplicate() {
  return refusal(
    'LEARNER_ONBOARD_DUPLICATE_NUMBER',
    'This school learner number is already recorded at this school; nothing was merged, updated or created',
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

/**
 * A tenant child-consent policy is enabled, but onboarding records no date of birth
 * (PROFILE-R2 Q27), so minor status cannot be established. Refused rather than treated
 * as an adult.
 */
export function consentAgeUnknown() {
  return refusal(
    'LEARNER_ONBOARD_CONSENT_AGE_UNKNOWN',
    'The tenant child-consent policy is enabled and onboarding records no date of birth, so minor status cannot be established; nothing was written',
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
    cohort_version_id: dto.cohort_version_id,
    effective_from: dto.effective_from,
  });
}

export function normalizeName(value: string | null | undefined): string {
  return (value ?? '').normalize('NFC').trim().toLocaleLowerCase('en');
}

export interface StoredLearner {
  id: string;
  organization_id: string;
  deleted_at: Date | null;
}

/**
 * Single-entry duplicate rule (PROFILE-R2 Q12; the school learner number is the unique
 * key, LB-06-F01 constraint 2). No stored record: nothing to decide. A stored record of
 * another school or a deleted record refuses as a number conflict. A live record of this
 * school refuses as a duplicate, whatever its identity: nothing is merged, updated or
 * reused. A name match under a different number is never consulted, so it never merges.
 * Stored values are never echoed.
 */
export function assertNumberAvailable(
  stored: StoredLearner | null,
  organizationId: string,
): void {
  if (!stored) return;
  if (stored.organization_id !== organizationId || stored.deleted_at) {
    throw learnerNumberConflict();
  }
  throw learnerNumberDuplicate();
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
      deleted_at: true,
    },
  });
}

/**
 * Durable replay (PROFILE-R2 Q26): the learner-keyed intent record, unique by tenant and
 * intent, is the receipt. The same intent with the same content returns the learner it
 * created with no second effect; the same intent with other content is refused.
 * Compatibility: an intent committed before this record existed left a membership as its
 * receipt. Such an intent is replayed as a replay (never re-applied); its content is not
 * re-compared, because its stored digest predates the minimum-data digest.
 */
export async function findOnboardReplay(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  intentId: string,
  digest: string,
): Promise<{ learner_id: string } | null> {
  const row = await tx.learner_onboard_intents.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      intent_id: intentId,
    },
    select: { learner_id: true, request_digest: true },
  });
  if (row) {
    if (row.request_digest !== digest) throw onboardIntentReused();
    return { learner_id: row.learner_id };
  }
  const legacy = await tx.enrolment_memberships.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      intent_id: intentId,
    },
    select: { learner_id: true },
  });
  return legacy ? { learner_id: legacy.learner_id } : null;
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
