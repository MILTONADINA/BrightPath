import type {
  AttendanceDraft,
  MarkedAttendanceStatus,
} from "./attendance-marking-guard";

/**
 * BP-ATTENDANCE-BULK-001 (FR-003): bulk marking is available only if the school
 * separately approved it. No approved school-policy representation exists yet
 * (LB-07 leaves "mark all remaining as present" open; FIRST_SCHOOL_PORTAL_V1
 * lists the row as Disabled). Fail closed. Mirrors the backend refusal in
 * backend/src/attendance/attendance-bulk-policy.helper.ts; do not enable it
 * without an approved source.
 */
export function isAttendanceBulkMarkingApproved(): boolean {
  return false;
}

/** Learners with no deliberate mark yet (FR-002: every learner starts unmarked). */
export function unmarkedStudentIds(
  attendance: AttendanceDraft,
  studentIds: readonly string[],
): string[] {
  return studentIds.filter(
    (studentId) => (attendance[studentId]?.status ?? "unmarked") === "unmarked",
  );
}

/**
 * Returns a new draft with one status applied to the unmarked learners only.
 * Marked learners are never overwritten; the input draft is not mutated, so it
 * can serve as the undo snapshot.
 */
export function applyBulkStatus(
  attendance: AttendanceDraft,
  studentIds: readonly string[],
  status: MarkedAttendanceStatus,
): AttendanceDraft {
  const next: AttendanceDraft = { ...attendance };
  for (const studentId of unmarkedStudentIds(attendance, studentIds)) {
    next[studentId] = { status, remarks: attendance[studentId]?.remarks ?? "" };
  }
  return next;
}

/**
 * Feature 40 FR-004 (OWNER-UX-001-Q2): the first cohort runs attendance in the
 * portal, online-only, and a whole register commits in ONE save action: one
 * entries write (POST /attendance/entries/bulk) carrying every learner. This
 * mirrors the backend bound MAX_BULK_ATTENDANCE_ENTRIES in
 * backend/src/attendance/dto/upsert-attendance-entry.dto.ts.
 */
export const REGISTER_SINGLE_COMMIT_MAX_ENTRIES = 500;

/** The register size FR-004 measures end to end (50 learners). */
export const FR004_REGISTER_LEARNERS = 50;

/** True when a register of `learners` commits in one entries write. */
export function fitsOneRegisterCommit(learners: number): boolean {
  return Number.isInteger(learners) && learners > 0 && learners <= REGISTER_SINGLE_COMMIT_MAX_ENTRIES;
}
