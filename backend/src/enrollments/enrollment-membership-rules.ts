/**
 * BP-ENROLMENT-CREATE-001 prerequisite (FR-021..023, LB-06-F01): an existing
 * learner of this school whose status permits a membership in the period.
 *
 * FAIL CLOSED. Neither the spec, BLUEPRINT.md nor LB-07 decides whether
 * inactive, suspended (or legacy `enrolled`) learners may receive a new
 * membership, and the spec says the rule set is school-owned, never a universal
 * default. Only `active` is permitted until the school decides otherwise.
 * Owner question (open): should `inactive`, `suspended` or `enrolled` be
 * permitted for a school-owned rule set? Changing the answer is a one-line
 * change to this constant; the single and batch paths both read it.
 */
export const PERMITTED_LEARNER_STATUSES: readonly string[] = ['active'];

/**
 * Version of the membership rule set above. Every membership audit fact
 * (single create and batch item) records it as its policy version.
 */
export const MEMBERSHIP_RULE_SET_VERSION = 'BP-ENROLMENT-CREATE-001/v1';

/** The reason recorded on every membership CREATE audit fact (both paths). */
export const MEMBERSHIP_CREATE_REASON = 'BP-ENROLMENT-CREATE-001';

/**
 * academic_years.status values that close a period. The only closing write in
 * the backend is the archive on remove (academic-years.service.ts); every other
 * status (the create default is 'active') is an open period.
 */
export const CLOSED_PERIOD_STATUSES: readonly string[] = ['archived'];

/** Typed reasons a membership is refused. Shared by the single and batch paths. */
export type MembershipRefusalReason =
  | 'learner_not_found'
  | 'learner_status_not_permitted'
  | 'period_not_found'
  | 'period_closed'
  | 'section_not_found'
  | 'section_not_in_period'
  | 'section_full'
  | 'active_in_other_section';

export function isPermittedLearnerStatus(status: string): boolean {
  return PERMITTED_LEARNER_STATUSES.includes(status);
}

export function isOpenPeriodStatus(status: string): boolean {
  return !CLOSED_PERIOD_STATUSES.includes(status);
}
