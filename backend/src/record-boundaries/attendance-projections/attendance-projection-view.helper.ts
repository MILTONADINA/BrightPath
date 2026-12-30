import {
  countAttendanceEntries,
  projectAttendanceRate,
} from '../../attendance/attendance-projection-counts.helper';
import {
  labelAttendanceProjection,
  type AttendanceIncompleteReason,
  type AttendancePolicyVersionRef,
  type AttendanceProjectionPeriod,
} from '../../attendance/attendance-projection-labels.helper';
import {
  isRecordBoundaryGranted,
  RECORD_BOUNDARY_OPERATIONS,
} from '../../common/capabilities/record-boundaries.capabilities';
import { recordDigest } from '../record-boundary-common.helper';
import type { RecordBoundariesAttendanceCourseProjectionDto } from './dto/attendance-projection.dto';
import type { ProjectionMarkRow } from './attendance-projection-source.helper';

export interface CourseProjectionContext {
  period: AttendanceProjectionPeriod;
  timezone: string;
  policy: AttendancePolicyVersionRef | null;
}

/** Committed statuses as the shared counter names them; UNMARKED is null. */
function counterStatus(status: string): string | null {
  return status === 'UNMARKED' ? null : status.toLowerCase();
}

/**
 * One learner's projection for one cohort (FR-015): exact numerator,
 * denominator and exclusions, the source version of the commits and
 * corrections read, and truthful incompleteness (uncommitted sessions, marks
 * committed under a policy version other than the one in force).
 */
export function toCourseProjection(
  cohort: { id: string; name: string },
  learnerId: string,
  rows: ProjectionMarkRow[],
  ctx: CourseProjectionContext,
): RecordBoundariesAttendanceCourseProjectionDto {
  const mine = rows.filter(
    (r) => r.cohortId === cohort.id && r.learnerId === learnerId,
  );
  const committed = mine.filter((r) => r.status !== null);
  const tally = new Map<string | null, number>();
  for (const row of committed) {
    const key = counterStatus(row.status as string);
    tally.set(key, (tally.get(key) ?? 0) + 1);
  }
  const counts = countAttendanceEntries(
    [...tally.entries()].map(([status, n]) => ({
      status,
      _count: { status: n },
    })),
  );
  const uncommitted = mine.length - committed.length;
  const extra: AttendanceIncompleteReason[] = [];
  if (uncommitted > 0) extra.push('UNCOMMITTED_SESSIONS');
  if (committed.some((r) => r.policyVersionId !== (ctx.policy?.id ?? null))) {
    extra.push('CHANGED_POLICY');
  }
  const versionIds = committed.flatMap((r) => r.versionIds).sort();
  return {
    cohort_id: cohort.id,
    cohort_name: cohort.name,
    learner_id: learnerId,
    source_version: versionIds.length
      ? recordDigest({
          cohort: cohort.id,
          learner: learnerId,
          versions: versionIds,
        })
      : null,
    committed_sessions: committed.length,
    uncommitted_sessions: uncommitted,
    projection: labelAttendanceProjection(projectAttendanceRate(counts), {
      period: ctx.period,
      timezone: ctx.timezone,
      policy: ctx.policy,
      policyScopeResolved: true,
      extraIncompleteReasons: extra,
    }),
  };
}

/**
 * FR-015: a warning is shown only when the warning-display capability is
 * approved AND a reasoned warning exists. The capability is deny-by-default
 * (OWNER-GRANT-001) and no reasoned-warning record exists in this release, so
 * this is always false and the response carries no warning key at all. A
 * percentage alone never creates a warning.
 */
export function attendanceWarningsDisplayable(
  roles: readonly string[],
): boolean {
  const approved = isRecordBoundaryGranted(
    RECORD_BOUNDARY_OPERATIONS.ATTENDANCE_WARNING_DISPLAY,
    roles,
  );
  const reasonedWarningSourceExists = false;
  return approved && reasonedWarningSourceExists;
}
