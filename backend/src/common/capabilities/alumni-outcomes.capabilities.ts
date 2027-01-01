/**
 * Feature 49 capability ids. A role label grants nothing (CLAUDE.md rule 10).
 * The listed ids are held only through a named school grant
 * (school-capability.catalogue.ts; PROVISIONAL, feature 49 "Stored holders").
 * An id that catalogue does not list, the retired ones and the wire ones
 * included, is held by nobody.
 */
export const ALUMNI_OUTCOMES_CAPABILITIES = {
  METRIC_ACTIVATE: 'alumni.outcomes.metric.activate',
  METRIC_READ: 'alumni.outcomes.metric.read',
  METRIC_WITHDRAW: 'alumni.outcomes.metric.withdraw',
  METRIC_KILL_SWITCH: 'alumni.outcomes.metric.kill_switch',
  COHORT_FREEZE: 'alumni.outcomes.cohort.freeze',
  EMPLOYMENT_REPORT_READ: 'alumni.outcomes.employment.read',
  GEOGRAPHY_READ: 'alumni.outcomes.geography.read',
  CHAPTER_CREATE: 'alumni.chapters.create',
  CHAPTER_APPROVE: 'alumni.chapters.approve',
  CHAPTER_READ: 'alumni.chapters.read',
  REGULATOR_SUBMIT: 'alumni.outcomes.regulator.submit',
  REGULATOR_CORRECT: 'alumni.outcomes.regulator.correct',
  JOURNEY_EVIDENCE_READ: 'alumni.journeys.read',
  WIRE_INITIATE: 'alumni.international.wire.initiate',
  WIRE_RECONCILE_READ: 'alumni.international.wire.reconcile',
} as const;

export type AlumniOutcomesCapability =
  (typeof ALUMNI_OUTCOMES_CAPABILITIES)[keyof typeof ALUMNI_OUTCOMES_CAPABILITIES];
