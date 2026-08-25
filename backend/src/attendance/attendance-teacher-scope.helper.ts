import { ForbiddenException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../auth/app-roles';

/**
 * Roles that legitimately need a cross-teacher view of attendance.
 *
 * Mirrors GradesTeacherStatsController.CROSS_TEACHER_ROLES — the same decision
 * for the same shape of dashboard, so the two must not drift.
 */
export const ATTENDANCE_CROSS_TEACHER_ROLES: readonly AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.SENIOR_MASTER,
  APP_ROLES.HOD,
  APP_ROLES.HOD_TVET,
];

/**
 * Object-level authorization for GET /attendance/stats/teacher/:teacherId.
 *
 * The route admits TEACHER and forwarded the raw path param straight into the
 * query, so any teacher could read any colleague's attendance dashboard by id —
 * marked/unmarked session counts and attendance rates — and enumerate staff by
 * probing ids. The role check alone is not authorization: it says the caller is
 * *a* teacher, not that this is *their* dashboard.
 *
 * `teacherId` is compared against the caller's `sub` rather than a staff id
 * because the underlying query filters `attendance_records.marked_by`, which
 * holds the USER id of whoever marked the register. Comparing against a staff
 * id here would deny every legitimate self-read.
 */
export function assertAttendanceTeacherScope(
  roles: readonly AppRole[] | undefined,
  callerUserId: string,
  teacherId: string,
): void {
  const privileged = (roles ?? []).some((role) =>
    ATTENDANCE_CROSS_TEACHER_ROLES.includes(role),
  );
  if (privileged) return;
  if (callerUserId && callerUserId === teacherId) return;

  throw new ForbiddenException(
    'You may only view your own teacher attendance dashboard',
  );
}
