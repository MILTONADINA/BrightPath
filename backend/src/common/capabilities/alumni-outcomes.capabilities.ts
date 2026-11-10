/**
 * Feature 49 capabilities. Authority is a capability per purpose plus the
 * tenant/leaf predicate (spec "API Requirements"); a role label never grants
 * a capability by itself (CLAUDE.md rule 10, RBAC.md).
 *
 * Grants are DENY-BY-DEFAULT: OWNER-GRANT-001 (which role holds which alumni
 * outcome capability) is undecided, so the grant table is empty and every
 * capability check refuses. Adding a grant is an owner decision recorded in
 * the register, never an agent default.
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

/** role -> capabilities. Empty until OWNER-GRANT-001 is decided. */
export const ALUMNI_OUTCOMES_GRANTS: Readonly<
  Record<string, readonly AlumniOutcomesCapability[]>
> = Object.freeze({});

export function rolesHoldAlumniOutcomesCapability(
  roles: readonly string[] | undefined,
  capability: AlumniOutcomesCapability,
  grants: Readonly<
    Record<string, readonly AlumniOutcomesCapability[]>
  > = ALUMNI_OUTCOMES_GRANTS,
): boolean {
  if (!roles || roles.length === 0) return false;
  return roles.some((role) =>
    Object.prototype.hasOwnProperty.call(grants, role)
      ? (grants[role] ?? []).includes(capability)
      : false,
  );
}
