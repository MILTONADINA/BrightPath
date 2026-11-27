import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCourseSessionAttendanceAvailable,
  COURSE_SESSION_CRITERIA,
  COURSE_SESSION_OPERATIONS,
  isCourseSessionCriterionApproved,
  isCourseSessionRequest,
  refuseCourseSessionRequest,
  unapprovedCourseSessionCriteria,
} from './attendance-course-session.helper';

function refusal(work: () => void): DomainException | undefined {
  try {
    work();
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  return undefined;
}

/**
 * FR-009 (BP-ATTENDANCE-COMMIT-001; BP-BLUEPRINT-0518-R05-AC-001): reuse of
 * attendance capture/commit identifiers for a course session is not approval;
 * course-enrolment, evidence-source and eligibility criteria stay separate and
 * each reused operation keeps its own criterion.
 */
describe('FR-009 course-session capture and commit are explicitly unavailable', () => {
  it.each(COURSE_SESSION_OPERATIONS)(
    '%s refuses with ATTENDANCE.COURSE_SESSION.UNAVAILABLE (409)',
    (operation) => {
      const error = refusal(() =>
        assertCourseSessionAttendanceAvailable(operation),
      );
      expect(error).toBeInstanceOf(DomainException);
      expect(error?.code).toBe(ErrorCode.ATTENDANCE_COURSE_SESSION_UNAVAILABLE);
      expect(error?.getStatus()).toBe(409);
      expect(error?.details).toEqual({
        operation,
        unapproved_criteria: [...COURSE_SESSION_CRITERIA],
      });
    },
  );

  it('each operation keeps its own three criteria; none is approved', () => {
    expect(Array.from(COURSE_SESSION_OPERATIONS).length).toBeGreaterThan(0);
    for (const operation of COURSE_SESSION_OPERATIONS) {
      for (const criterion of COURSE_SESSION_CRITERIA) {
        expect(isCourseSessionCriterionApproved(operation, criterion)).toBe(
          false,
        );
      }
      expect(unapprovedCourseSessionCriteria(operation)).toEqual([
        'COURSE_ENROLMENT',
        'EVIDENCE_SOURCE',
        'ELIGIBILITY',
      ]);
    }
  });

  it('recognises a course-session request by course, course session or course session kind', () => {
    expect(isCourseSessionRequest({ course_id: 'c1' })).toBe(true);
    expect(isCourseSessionRequest({ course_session_id: 'cs1' })).toBe(true);
    expect(isCourseSessionRequest({ session_type: 'lecture' })).toBe(true);
    expect(isCourseSessionRequest({ session_type: 'course_tutorial' })).toBe(
      true,
    );
    expect(isCourseSessionRequest({})).toBe(false);
    expect(
      isCourseSessionRequest({ course_id: null, session_type: 'morning' }),
    ).toBe(false);
  });

  it('a course-session request is refused; a school-session request passes to its own path', () => {
    expect(
      refusal(() => refuseCourseSessionRequest('commit', { course_id: 'c1' }))
        ?.code,
    ).toBe(ErrorCode.ATTENDANCE_COURSE_SESSION_UNAVAILABLE);
    expect(
      refusal(() => refuseCourseSessionRequest('capture', {})),
    ).toBeUndefined();
  });

  it('the refusal discloses no learner, course or roster data', () => {
    const error = refusal(() =>
      refuseCourseSessionRequest('capture', { course_id: 'secret-course' }),
    );
    expect(JSON.stringify(error?.getResponse())).not.toContain('secret-course');
  });
});
