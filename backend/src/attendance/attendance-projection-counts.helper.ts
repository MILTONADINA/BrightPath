// BP-ATTENDANCE-PROJECTION-001 (FR-013, FR-014): attendance projections state
// their numerator and denominator and never present an empty denominator as a
// rate. UNMARKED (null status) entries are not counted at all. The rate basis
// is the existing present-over-counted-marks formula; excused and policy-version
// treatment are school policy values (LB-07) and are deliberately not invented here.

/**
 * POLICY_UNPUBLISHED is set only by the labelled projection
 * (attendance-projection-labels.helper.ts) when no published attendance policy
 * binds the figures; projectAttendanceRate itself never returns it.
 */
export type AttendanceRateState =
  | 'COMPUTED'
  | 'NO_MARKED_ENTRIES'
  | 'POLICY_UNPUBLISHED';

export interface AttendanceProjectionCounts {
  present: number;
  absent: number;
  late: number;
  excused: number;
  total: number;
  /** UNMARKED entries: excluded from the denominator, reported as exclusions. */
  unmarked: number;
}

export interface AttendanceProjection extends Omit<
  AttendanceProjectionCounts,
  'unmarked'
> {
  numerator: number;
  denominator: number;
  exclusions: number;
  exclusionBasis: 'UNMARKED';
  attendanceRate: number;
  rateState: AttendanceRateState;
  rateBasis: 'PRESENT_OVER_COUNTED_MARKS';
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
  const { unmarked, ...rest } = counts;
  return {
    ...rest,
    numerator,
    denominator,
    exclusions: unmarked,
    exclusionBasis: 'UNMARKED',
    // Kept numeric for existing consumers; rateState is the authoritative label.
    attendanceRate: hasDenominator ? (numerator / denominator) * 100 : 0,
    rateState: hasDenominator ? 'COMPUTED' : 'NO_MARKED_ENTRIES',
    rateBasis: 'PRESENT_OVER_COUNTED_MARKS',
  };
}
