import type { AppRole } from '../../auth/app-roles';

/**
 * Feature 89 timetable capabilities. Each of the four independent operations
 * (draft, publish, view, withdraw/supersede) has its own capability, catalogue id,
 * actor set and effect; holding one never implies another (FR-010, FR-017).
 * Exceptions, utilization and policy configuration are separate capabilities too.
 *
 * Grants are deny-by-default: OWNER-GRANT-001 (which assignment holds which
 * capability) is undecided, so the shipped grant table is empty and every
 * capability-guarded timetable route refuses until the owner decides. A role label,
 * rank or wildcard never creates authority here.
 */
export const TIMETABLE_CAPABILITY = {
  DRAFT: 'timetable.draft',
  PUBLISH: 'timetable.publish',
  VIEW: 'timetable.view',
  WITHDRAW: 'timetable.withdraw',
  EXCEPTION: 'timetable.exception.record',
  UTILIZATION: 'timetable.utilization.read',
  POLICY: 'timetable.policy.configure',
} as const;

export type TimetableCapability =
  (typeof TIMETABLE_CAPABILITY)[keyof typeof TIMETABLE_CAPABILITY];

/** Catalogue operation ids (LB-09 has not assigned final ids; the requirement rows stand in). */
export const TIMETABLE_CATALOGUE_OPERATION_ID: Readonly<
  Record<TimetableCapability, string>
> = {
  [TIMETABLE_CAPABILITY.DRAFT]: 'BP-TIMETABLE-DRAFT-001',
  [TIMETABLE_CAPABILITY.PUBLISH]: 'BP-TIMETABLE-PUBLISH-001',
  [TIMETABLE_CAPABILITY.VIEW]: 'BP-TIMETABLE-VIEW-001',
  [TIMETABLE_CAPABILITY.WITHDRAW]: 'BP-TIMETABLE-WITHDRAW-001',
  [TIMETABLE_CAPABILITY.EXCEPTION]: 'BP-BLUEPRINT-0515-001',
  [TIMETABLE_CAPABILITY.UTILIZATION]: 'BP-BLUEPRINT-0516-001',
  [TIMETABLE_CAPABILITY.POLICY]: 'BP-BLUEPRINT-0514-001',
};

/** What each operation is allowed to change. The effects are disjoint by design. */
export const TIMETABLE_OPERATION_EFFECT: Readonly<
  Record<TimetableCapability, string>
> = {
  [TIMETABLE_CAPABILITY.DRAFT]: 'writes_draft_version',
  [TIMETABLE_CAPABILITY.PUBLISH]: 'publishes_validated_draft_and_moves_pointer',
  [TIMETABLE_CAPABILITY.VIEW]: 'reads_current_published_version',
  [TIMETABLE_CAPABILITY.WITHDRAW]: 'records_withdrawal_fact',
  [TIMETABLE_CAPABILITY.EXCEPTION]: 'records_clash_exception',
  [TIMETABLE_CAPABILITY.UTILIZATION]: 'reads_utilization_report',
  [TIMETABLE_CAPABILITY.POLICY]: 'appends_policy_version',
};

/** The four operations whose mappings must stay independent. */
export const TIMETABLE_FOUR_OPERATIONS = [
  TIMETABLE_CAPABILITY.DRAFT,
  TIMETABLE_CAPABILITY.PUBLISH,
  TIMETABLE_CAPABILITY.VIEW,
  TIMETABLE_CAPABILITY.WITHDRAW,
] as const;

/** Which assignment roles hold which capability. */
export type TimetableCapabilityGrants = Readonly<
  Record<TimetableCapability, readonly AppRole[]>
>;

/** OWNER-GRANT-001 is undecided: nobody holds any timetable capability by default. */
export const TIMETABLE_CAPABILITY_GRANTS_DENY_ALL: TimetableCapabilityGrants = {
  [TIMETABLE_CAPABILITY.DRAFT]: [],
  [TIMETABLE_CAPABILITY.PUBLISH]: [],
  [TIMETABLE_CAPABILITY.VIEW]: [],
  [TIMETABLE_CAPABILITY.WITHDRAW]: [],
  [TIMETABLE_CAPABILITY.EXCEPTION]: [],
  [TIMETABLE_CAPABILITY.UTILIZATION]: [],
  [TIMETABLE_CAPABILITY.POLICY]: [],
};

/** DI token for the grant table. */
export const TIMETABLE_CAPABILITY_GRANTS_TOKEN = 'TIMETABLE_CAPABILITY_GRANTS';

/** True only when `role` is explicitly granted exactly this capability. */
export function roleHoldsTimetableCapability(
  grants: TimetableCapabilityGrants,
  capability: TimetableCapability,
  role: string,
): boolean {
  return (grants[capability] ?? []).some((granted) => granted === role);
}
