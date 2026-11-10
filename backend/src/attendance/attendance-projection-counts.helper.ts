// BP-ATTENDANCE-PROJECTION-001 (FR-013, FR-014): attendance projections state
// their numerator and denominator and never present an empty denominator as a
// rate. UNMARKED (null status) entries are not counted at all. The rate basis
// is the existing present-over-counted-marks formula; excused and policy-version
// treatment are school policy values (LB-07) and are deliberately not invented here.

export type AttendanceRateState = 'COMPUTED' | 'NO_MARKED_ENTRIES';

export interface AttendanceProjectionCounts {
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
  /** UNMARKED entries: excluded from the denominator, never counted as absence. */
  unmarked: number;
}

export interface AttendanceProjection extends AttendanceProjectionCounts {
  numerator: number;
  denominator: number;
  attendanceRate: number;
  rateState: AttendanceRateState;
  rateBasis: 'PRESENT_OVER_COUNTED_MARKS';
  exclusions: { unmarked: number };
}

/**
 * BP-ATTENDANCE-PROJECTION-001 (FR-013): every projection names the period it
 * covers, the tenant timezone its dates were evaluated in, and the policy
 * version it is interpreted under. Legacy entries are not bound to a configured
 * attendance_policy_versions row, so the policy is labelled honestly as
 * unversioned rather than given an invented version number.
 */
export interface AttendanceProjectionLabels {
  timezone: string;
  period: { startDate: string | null; endDate: string | null };
  policy: { source: 'LEGACY_UNVERSIONED'; version: null };
}

export function labelAttendanceProjection(
  projection: AttendanceProjection,
  labels: AttendanceProjectionLabels,
): AttendanceProjection & AttendanceProjectionLabels {
  return { ...projection, ...labels };
}

export function countAttendanceEntries(
  entries: { status: string | null; _count: { status: number } }[],
): AttendanceProjectionCounts {
  const counts: AttendanceProjectionCounts = {
    present: 0,
    absent: 0,
    late: 0,
    excused: 0,
    total: 0,
    unmarked: 0,
  };
  entries.forEach((entry) => {
    if (!entry.status) {
      counts.unmarked += entry._count.status;
      return;
    }
    const n = entry._count.status;
    counts.total += n;
    if (isCountedStatus(entry.status)) counts[entry.status] += n;
  });
  return counts;
}

const COUNTED_STATUSES = ['present', 'absent', 'late', 'excused'] as const;
type CountedStatus = (typeof COUNTED_STATUSES)[number];
function isCountedStatus(status: string): status is CountedStatus {
  return (COUNTED_STATUSES as readonly string[]).includes(status);
}

export function projectAttendanceRate(
  counts: AttendanceProjectionCounts,
): AttendanceProjection {
  const denominator = counts.total;
  const numerator = counts.present;
  const hasDenominator = denominator > 0;
  return {
    ...counts,
    numerator,
    denominator,
    // Kept numeric for existing consumers; rateState is the authoritative label.
    attendanceRate: hasDenominator ? (numerator / denominator) * 100 : 0,
    rateState: hasDenominator ? 'COMPUTED' : 'NO_MARKED_ENTRIES',
    rateBasis: 'PRESENT_OVER_COUNTED_MARKS',
    exclusions: { unmarked: counts.unmarked },
  };
}
