import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-004 / US-85.4: a course-session version binds an exact offering, period, interval,
 * timezone/calendar version, room and staff assignment. An inconsistent version is
 * rejected before publication.
 */
export interface CourseSessionVersion {
  offeringId: string;
  periodId: string;
  startsAtIso: string;
  endsAtIso: string;
  timezone: string;
  calendarVersion: string;
  roomId: string | null;
  staffId: string;
  timetableVersion: number;
}

export interface OfferingFacts {
  offeringId: string;
  periodId: string;
  periodStartIso: string;
  periodEndIso: string;
  timetableVersion: number;
  /** School timezone the period is authored in; a stale reference is refused. */
  timezone: string;
  /** Academic calendar version the period belongs to; a stale one is refused. */
  calendarVersion: string;
}

export interface StaffAssignmentFacts {
  staffId: string;
  offeringId: string;
  effectiveFromIso: string;
  effectiveToIso: string | null;
  active: boolean;
}

export interface SessionVersionVerdict {
  valid: boolean;
  code: ErrorCode | null;
  violations: string[];
}

export function sessionVersionValid(
  s: CourseSessionVersion,
  offering: OfferingFacts | null,
  assignment: StaffAssignmentFacts | null,
): SessionVersionVerdict {
  const v: string[] = [];
  const start = Date.parse(s.startsAtIso);
  const end = Date.parse(s.endsAtIso);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start)
    v.push('interval.invalid');
  if (s.timezone.trim() === '' || s.calendarVersion.trim() === '')
    v.push('time_basis.missing');
  if (!offering) v.push('offering.missing');
  else {
    if (offering.offeringId !== s.offeringId) v.push('offering.mismatch');
    if (offering.periodId !== s.periodId) v.push('period.mismatch');
    if (offering.timetableVersion !== s.timetableVersion)
      v.push('timetable_version.mismatch');
    // A timezone or calendar version that changed after drafting is a stale reference.
    if (offering.timezone !== s.timezone) v.push('timezone.mismatch');
    if (offering.calendarVersion !== s.calendarVersion) {
      v.push('calendar_version.mismatch');
    }
    if (
      start < Date.parse(offering.periodStartIso) ||
      end > Date.parse(offering.periodEndIso)
    ) {
      v.push('interval.outside_period');
    }
  }
  if (!assignment) v.push('staff_assignment.missing');
  else {
    if (
      assignment.staffId !== s.staffId ||
      assignment.offeringId !== s.offeringId
    ) {
      v.push('staff_assignment.mismatch');
    }
    if (!assignment.active) v.push('staff_assignment.inactive');
    if (
      start < Date.parse(assignment.effectiveFromIso) ||
      (assignment.effectiveToIso !== null &&
        end > Date.parse(assignment.effectiveToIso))
    ) {
      v.push('staff_assignment.outside_effective_window');
    }
  }
  return {
    valid: v.length === 0,
    code:
      v.length === 0
        ? null
        : ErrorCode.TERTIARY_ATTENDANCE_SESSION_VERSION_INVALID,
    violations: v,
  };
}

/** duration is derived from the interval, never stored independently. */
export function durationMinutes(
  s: Pick<CourseSessionVersion, 'startsAtIso' | 'endsAtIso'>,
): number {
  return Math.round(
    (Date.parse(s.endsAtIso) - Date.parse(s.startsAtIso)) / 60000,
  );
}
