/** Projection states (FR-001). None is ever coerced to a failure value. */
export const TVET_COMPETENCY_STATES = [
  'unassessed',
  'missing',
  'pending',
  'conflicted',
  'invalidated',
  'assessed',
] as const;
export type TvetCompetencyState = (typeof TVET_COMPETENCY_STATES)[number];

/** Report buckets: assessed splits by vocabulary class. */
export const TVET_COMPETENCY_COUNT_KEYS = [
  'competent',
  'notYetCompetent',
  'unassessed',
  'missing',
  'pending',
  'conflicted',
  'invalidated',
] as const;
export type TvetCompetencyCountKey =
  (typeof TVET_COMPETENCY_COUNT_KEYS)[number];

export type TvetCompetencyClass = 'competent' | 'notYetCompetent';
