import { ErrorCode } from '../../common/errors/error-codes';
import { assertOperationApproved } from '../record-boundary-common.helper';

/**
 * BP-ATTENDANCE-PROJECTION-001, FR-016 (attendance exports).
 *
 * Export generation waits on OWNER-EXPORT-001 (RECORD_BOUNDARY_PROFILE_DENIED),
 * so the approval helper fails closed and is evaluated before any domain read.
 * Retrieval is a separate capability (ATTENDANCE_EXPORT_RETRIEVE) whose grant is
 * empty until OWNER-GRANT-001 is decided. Do not add an enabling switch the
 * specification does not name.
 */
export function isAttendanceExportGenerationApproved(): boolean {
  return false;
}

export function assertAttendanceExportGenerationApproved(
  approved: boolean,
): void {
  assertOperationApproved(
    approved,
    ErrorCode.ATTENDANCE_EXPORT_NOT_APPROVED,
    'Attendance export generation is not enabled for this school',
  );
}

/** Export source migration this module fails closed against. */
export const ATTENDANCE_EXPORTS_MIGRATION =
  '20261110124521_31_record_boundary_records.sql';

/**
 * The only export purpose: a staff-internal cohort register. Any aggregate that
 * leaves the school's own authorised staff is a different purpose with its own
 * (higher) floor and is not offered here.
 */
export const ATTENDANCE_EXPORT_PURPOSES = [
  'STAFF_INTERNAL_COHORT_REGISTER',
] as const;
export type AttendanceExportPurpose =
  (typeof ATTENDANCE_EXPORT_PURPOSES)[number];

/**
 * LB-08-SUPPRESSION (DECIDED-PENDING-EVIDENCE): staff-internal learner
 * aggregates are suppressed below 5 learners, in deny mode (no rows and no
 * count), identically for rows, counts, totals and exports. Counsel or school
 * policy may raise the floor, never lower it.
 */
export const ATTENDANCE_EXPORT_SUPPRESSION_FLOOR = 5;

/**
 * Size bounds (feature 31 Performance: "exports are bounded jobs with size
 * caps"). The numeric caps are provisional engineering bounds pending LB-34
 * calibration: one academic year of days, a bounded session count and a mark
 * cap that covers 1,500 learners would never fit in one cohort export anyway.
 */
export const ATTENDANCE_EXPORT_MAX_PERIOD_DAYS = 366;
export const ATTENDANCE_EXPORT_MAX_SESSIONS = 500;
export const ATTENDANCE_EXPORT_MAX_MARKS = 50_000;

/** Present over counted committed marks, the existing projection basis (FR-013). */
export const ATTENDANCE_EXPORT_RATE_BASIS = 'PRESENT_OVER_COUNTED_MARKS';
