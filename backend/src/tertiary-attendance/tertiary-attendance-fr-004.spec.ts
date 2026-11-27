import { ErrorCode } from '../common/errors/error-codes';
import {
  CourseSessionVersion,
  OfferingFacts,
  StaffAssignmentFacts,
  durationMinutes,
  sessionVersionValid,
} from './tertiary-attendance-session-version.helper';

const session: CourseSessionVersion = {
  offeringId: 'o1',
  periodId: 'p1',
  startsAtIso: '2026-03-10T08:00:00Z',
  endsAtIso: '2026-03-10T10:00:00Z',
  timezone: 'Africa/Lagos',
  calendarVersion: 'c1',
  roomId: 'r1',
  staffId: 'st1',
  timetableVersion: 3,
};
const offering: OfferingFacts = {
  offeringId: 'o1',
  periodId: 'p1',
  periodStartIso: '2026-03-01T00:00:00Z',
  periodEndIso: '2026-06-30T00:00:00Z',
  timetableVersion: 3,
  timezone: 'Africa/Lagos',
  calendarVersion: 'c1',
};
const assign: StaffAssignmentFacts = {
  staffId: 'st1',
  offeringId: 'o1',
  effectiveFromIso: '2026-01-01T00:00:00Z',
  effectiveToIso: null,
  active: true,
};

describe('FR-004 course session version', () => {
  it('accepts a consistent version and derives duration from the interval', () => {
    expect(sessionVersionValid(session, offering, assign)).toEqual({
      valid: true,
      code: null,
      violations: [],
    });
    expect(durationMinutes(session)).toBe(120);
  });

  it.each([
    [{ ...session, offeringId: 'o2' }, 'offering.mismatch'],
    [{ ...session, periodId: 'p2' }, 'period.mismatch'],
    [{ ...session, timetableVersion: 2 }, 'timetable_version.mismatch'],
    [{ ...session, endsAtIso: '2026-03-10T07:00:00Z' }, 'interval.invalid'],
    [
      { ...session, startsAtIso: '2026-02-01T08:00:00Z' },
      'interval.outside_period',
    ],
    [{ ...session, timezone: '' }, 'time_basis.missing'],
    [{ ...session, staffId: 'st9' }, 'staff_assignment.mismatch'],
  ])('rejects %j', (s, violation) => {
    const r = sessionVersionValid(s, offering, assign);
    expect(r.valid).toBe(false);
    expect(r.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID);
    expect(r.violations).toContain(violation);
  });

  it('rejects missing offering, missing or inactive or lapsed assignment', () => {
    expect(sessionVersionValid(session, null, assign).violations).toContain(
      'offering.missing',
    );
    expect(sessionVersionValid(session, offering, null).violations).toContain(
      'staff_assignment.missing',
    );
    expect(
      sessionVersionValid(session, offering, { ...assign, active: false })
        .violations,
    ).toContain('staff_assignment.inactive');
    expect(
      sessionVersionValid(session, offering, {
        ...assign,
        effectiveToIso: '2026-03-10T09:00:00Z',
      }).violations,
    ).toContain('staff_assignment.outside_effective_window');
  });
});
