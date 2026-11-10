import { TERMINAL_STUDENT_STATUSES } from '../students/student-status-transition.helper';
import { STUDENT_STATUSES } from '../students/dto/update-student-status.dto';

/**
 * BP-ENROLMENT-CREATE-001 prerequisite (FR-021..023, LB-06-F01): an existing
 * learner of this school whose status permits a membership in the period.
 *
 * The permitting set is derived, not invented. The single create path accepts
 * any live learner row of the tenant; the statuses the backend itself treats as
 * leaving the school are TERMINAL_STUDENT_STATUSES (withdrawn, graduated,
 * transferred). Soft-deleted rows are excluded by the query predicate, not here.
 * Every other status in STUDENT_STATUSES (active, enrolled, inactive, suspended)
 * is permitted. Whether inactive/suspended should be permitted is an open owner
 * question; it is recorded in the report, not decided here.
 */
export const PERMITTED_LEARNER_STATUSES: readonly string[] =
  STUDENT_STATUSES.filter((status) => !TERMINAL_STUDENT_STATUSES.has(status));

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
