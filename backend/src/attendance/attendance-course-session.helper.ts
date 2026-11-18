import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * BP-ATTENDANCE-COMMIT-001, FR-009 (BP-CAND-0518, BP-CAND-0524).
 *
 * Reusing the attendance capture/commit identifiers for a course (lecture)
 * session is NOT approval to capture or commit course attendance. A course
 * session needs three separate, separately approved criteria, and each reused
 * operation keeps its own:
 *
 *  - COURSE_ENROLMENT: the learner's current course/module registration
 *    (tertiary semantics, FR-024; never a school class membership);
 *  - EVIDENCE_SOURCE: how presence is evidenced for a course session;
 *  - ELIGIBILITY: what the attendance decides (course eligibility, warning or
 *    disclosure mapping).
 *
 * None of the three is specified or approved for any profile today, so every
 * course-session capture or commit refuses with one explicit, typed outcome,
 * before any domain read, before any saved/available UI and without falling
 * back to the school-session path. Approving one criterion never approves
 * another, and approving the school-session operations approves none of them.
 */

export const COURSE_SESSION_CRITERIA = [
  'COURSE_ENROLMENT',
  'EVIDENCE_SOURCE',
  'ELIGIBILITY',
] as const;

export type CourseSessionCriterion = (typeof COURSE_SESSION_CRITERIA)[number];

export const COURSE_SESSION_OPERATIONS = ['capture', 'commit'] as const;
export type CourseSessionOperation = (typeof COURSE_SESSION_OPERATIONS)[number];

/**
 * Approval of one criterion for one reused operation. Each (operation,
 * criterion) pair is its own decision; none exists yet, so all are false.
 */
export function isCourseSessionCriterionApproved(
  _operation: CourseSessionOperation,
  _criterion: CourseSessionCriterion,
): boolean {
  return false;
}

/** The criteria still unapproved for an operation, in a stable order. */
export function unapprovedCourseSessionCriteria(
  operation: CourseSessionOperation,
): CourseSessionCriterion[] {
  return COURSE_SESSION_CRITERIA.filter(
    (criterion) => !isCourseSessionCriterionApproved(operation, criterion),
  );
}

/**
 * Refuse a course-session capture or commit unless every one of its own
 * criteria is approved. The refusal names the operation and the missing
 * criteria; it discloses no learner, course or roster data.
 */
export function assertCourseSessionAttendanceAvailable(
  operation: CourseSessionOperation,
): void {
  const missing = unapprovedCourseSessionCriteria(operation);
  if (missing.length === 0) return;
  throw new DomainException(
    ErrorCode.ATTENDANCE_COURSE_SESSION_UNAVAILABLE,
    'Course-session attendance is not available: its enrolment, evidence and eligibility criteria are not approved',
    { operation, unapproved_criteria: missing },
  );
}

/**
 * True when a request targets a course session rather than a configured school
 * session: it names a course, a course session, or a course session kind.
 * Callers use this to route the request to the refusal above instead of the
 * school-session open/commit path.
 */
export function isCourseSessionRequest(request: {
  course_id?: unknown;
  course_session_id?: unknown;
  session_type?: unknown;
}): boolean {
  const named = (value: unknown) =>
    value !== undefined && value !== null && value !== '';
  return (
    named(request.course_id) ||
    named(request.course_session_id) ||
    (typeof request.session_type === 'string' &&
      /^(course|lecture|module)/i.test(request.session_type))
  );
}

/** Guard for any open/capture/commit entry point that may receive a course session. */
export function refuseCourseSessionRequest(
  operation: CourseSessionOperation,
  request: Parameters<typeof isCourseSessionRequest>[0],
): void {
  if (isCourseSessionRequest(request)) {
    assertCourseSessionAttendanceAvailable(operation);
  }
}
