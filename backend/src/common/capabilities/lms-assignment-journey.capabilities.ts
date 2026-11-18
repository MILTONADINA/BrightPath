/**
 * Capability vocabulary of the LMS assignment journey (feature 64, BPB-LMS-ASSIGNMENT-JOURNEY).
 * Names are provisional until the operation catalogue (LB-09) assigns the final ids.
 *
 * A role label never creates authority (RBAC.md). Grants are deny-by-default: no role holds any
 * journey capability until owner decision OWNER-GRANT-001 is recorded and the table below is
 * filled by that decision. A learner is authorised by current enrolment in the audience, not by
 * a capability, so the learner operations are absent here.
 */
export const LMS_JOURNEY_CAPABILITY = {
  PUBLISH: 'assignment.publish',
  GRADE: 'assignment.grade',
  EXTEND: 'assignment.extend',
  LATENESS_REVIEW: 'assignment.lateness.review',
} as const;

export type LmsJourneyCapability =
  (typeof LMS_JOURNEY_CAPABILITY)[keyof typeof LMS_JOURNEY_CAPABILITY];

/** Role to capability grants. Empty on purpose (OWNER-GRANT-001 undecided): deny by default. */
export const LMS_JOURNEY_ROLE_GRANTS: Readonly<
  Record<LmsJourneyCapability, readonly string[]>
> = {
  [LMS_JOURNEY_CAPABILITY.PUBLISH]: [],
  [LMS_JOURNEY_CAPABILITY.GRADE]: [],
  [LMS_JOURNEY_CAPABILITY.EXTEND]: [],
  [LMS_JOURNEY_CAPABILITY.LATENESS_REVIEW]: [],
};

/** Capabilities held by the given effective role names, derived only from the grant table. */
export function journeyCapabilitiesForRoles(
  roles: readonly string[],
  grants: Readonly<
    Record<LmsJourneyCapability, readonly string[]>
  > = LMS_JOURNEY_ROLE_GRANTS,
): ReadonlySet<LmsJourneyCapability> {
  const held = new Set<LmsJourneyCapability>();
  for (const capability of Object.values(LMS_JOURNEY_CAPABILITY)) {
    if (roles.some((role) => grants[capability].includes(role))) {
      held.add(capability);
    }
  }
  return held;
}
