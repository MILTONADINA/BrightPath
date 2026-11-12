/**
 * Capability ids for BPB-LMS-QUIZ-JOURNEY (feature 70), working labels until the ADR-007
 * catalogue binds `catalogue_operation_id` values. A role title or rank never creates any of
 * them (INV-AUTHZ-001): publication also needs a live staff assignment to the class/subject.
 *
 * Grants are deny-by-default under OWNER-GRANT-001: no grant source exists yet, so every
 * capability-gated quiz-journey operation refuses until one is bound.
 */
export const LMS_QUIZ_JOURNEY_CAPABILITIES = [
  /** Publish an immutable quiz version to the server-derived cohort (US-70.1). */
  'lms.quiz.publish',
  /** Read attempts of a published version for an assigned class (staff list). */
  'lms.quiz.attempts_read',
  /** Grant a reasoned, attributed accommodation extension to one attempt. */
  'lms.attempt.extend',
  /** Reconcile an expired or indeterminate attempt to its original identity. */
  'lms.attempt.reconcile',
] as const;

export type LmsQuizJourneyCapability =
  (typeof LMS_QUIZ_JOURNEY_CAPABILITIES)[number];
