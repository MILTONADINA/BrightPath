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
