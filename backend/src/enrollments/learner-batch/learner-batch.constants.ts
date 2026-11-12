/**
 * Feature 96 (BP-BLUEPRINT-0472-001) — learner roster batch vocabulary.
 *
 * A batch is validate-then-commit (FR-004): the validation pass writes only the
 * batch aggregate and its items, never a student or enrolment. Commit applies
 * each item in its own Serializable transaction (FR-003), so one failing
 * learner fails alone and the aggregate is never "committed" unless every item
 * is committed (FR-002).
 */

/** FR-004 / edge case: exactly 1,500 items succeed, 1,501 is refused by the DTO. */
export const LEARNER_BATCH_MAX_ITEMS = 1500;

/** NFR throughput: at most 100 items are processed per commit call (chunk). */
export const LEARNER_BATCH_CHUNK_SIZE = 100;

/** List pages never exceed 100 rows. */
export const LEARNER_BATCH_PAGE_MAX = 100;
export const LEARNER_BATCH_PAGE_DEFAULT = 50;

/** A commit worker holds the batch for this long; a crash is recovered by reclaim. */
export const LEARNER_BATCH_LEASE_MS = 5 * 60 * 1000;

/** Contract version stamped on every batch so a later shape change is detectable. */
export const LEARNER_BATCH_CONTRACT_VERSION = 1;

export const LEARNER_BATCH_STATES = {
  VALIDATED: 'validated',
  PROCESSING: 'processing',
  COMMITTED: 'committed',
  COMPLETED_WITH_FAILURES: 'completed_with_failures',
  CANCELLED: 'cancelled',
} as const;
export type LearnerBatchState =
  (typeof LEARNER_BATCH_STATES)[keyof typeof LEARNER_BATCH_STATES];

/** States from which commit may start or resume. */
export const LEARNER_BATCH_COMMITTABLE_STATES: readonly string[] = [
  LEARNER_BATCH_STATES.VALIDATED,
  LEARNER_BATCH_STATES.PROCESSING,
];

/** FR-001: one independent outcome per item; `pending` is pre-terminal. */
export const LEARNER_BATCH_OUTCOMES = {
  PENDING: 'pending',
  COMMITTED: 'committed',
  REJECTED: 'rejected',
  CONFLICTED: 'conflicted',
  INDETERMINATE: 'indeterminate',
  SKIPPED_DUPLICATE: 'skipped_duplicate',
} as const;
export type LearnerBatchOutcome =
  (typeof LEARNER_BATCH_OUTCOMES)[keyof typeof LEARNER_BATCH_OUTCOMES];

/**
 * Item-level reason codes (registered in ErrorCode, DOMAIN.CATEGORY.SPECIFIC).
 * Stored verbatim on learner_batch_items.error_code.
 */
export const LEARNER_BATCH_ITEM_CODES = {
  CAPACITY_CHANGED: 'ENROLMENT.BATCH.CAPACITY_CHANGED',
  DUPLICATE_LEARNER_NUMBER: 'ENROLMENT.BATCH.DUPLICATE_LEARNER_NUMBER',
  ITEM_REJECTED: 'ENROLMENT.BATCH.ITEM_REJECTED',
  LEARNER_CONFLICT: 'ENROLMENT.BATCH.LEARNER_CONFLICT',
  ENROLMENT_EXISTS: 'ENROLMENT.BATCH.ENROLMENT_EXISTS',
  FIELDS_REQUIRED: 'ENROLMENT.BATCH.FIELDS_REQUIRED',
  TARGET_INVALID: 'ENROLMENT.BATCH.TARGET_INVALID',
  OUTCOME_UNKNOWN: 'ENROLMENT.BATCH.OUTCOME_UNKNOWN',
  CONTENTION: 'ENROLMENT.BATCH.CONTENTION',
} as const;

/**
 * Learner record statuses that permit a new membership in the period
 * (BP-ENROLMENT-CREATE-001 prerequisite: "an existing learner record of this
 * school whose status permits a membership"). Any other status is `conflicted`.
 */
export const LEARNER_STATUSES_PERMITTING_MEMBERSHIP: readonly string[] = [
  'active',
  'admitted',
  'enrolled',
];

/** FR-006: the requested membership status is the only status accepted. */
export const LEARNER_BATCH_ITEM_STATUSES = ['enrolled'] as const;

/** FR-005: superseding outcome kinds (append-only). */
export const LEARNER_BATCH_SUPERSEDE_KINDS = [
  'correction',
  'exception',
  'appeal',
] as const;
export type LearnerBatchSupersedeKind =
  (typeof LEARNER_BATCH_SUPERSEDE_KINDS)[number];

/** Reason classes are classes only (no free-text personal data in audit). */
export const LEARNER_BATCH_SUPERSEDE_REASON_CLASSES = [
  'wrong_learner',
  'wrong_target',
  'data_entry_error',
  'policy_exception',
  'appeal_decision',
] as const;

/** FR-005: superseding outcomes a reasoned correction/exception/appeal may append. */
export const LEARNER_BATCH_SUPERSEDING_OUTCOMES = [
  'withdrawn',
  'resubmission_required',
  'upheld',
] as const;
export type LearnerBatchSupersedingOutcome =
  (typeof LEARNER_BATCH_SUPERSEDING_OUTCOMES)[number];
