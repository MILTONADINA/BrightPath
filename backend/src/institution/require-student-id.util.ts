import { BadRequestException } from '@nestjs/common';
import { ROLE_HIERARCHY } from '../auth/app-roles';

/**
 * Reject a missing/empty student_id for parent/student-only callers.
 *
 * ParentChildGuard only constrains a student_id that IS supplied. On the
 * snake_case `?student_id` institution reads (jss/practical-scores,
 * jss/career-interests, primary/kcpe-progress) the underlying service drops the
 * student filter when the id is omitted and would return EVERY student's rows
 * tenant-wide. Parent/student-only callers (ROLE_HIERARCHY >= 80) must therefore
 * supply a student_id; staff (level < 80) still get the tenant-wide list.
 *
 * Mirrors the inline `requireStudentIdForNonStaff` pattern added in
 * institution-pre-primary-logs.controller.ts (round 30).
 */
export function requireStudentIdForNonStaff(
  userRoles: string[] | undefined,
  studentId?: string,
): void {
  if (studentId) return;
  const roles = userRoles ?? [];
  const isParentOrStudentOnly =
    roles.length > 0 &&
    roles.every((role) => (ROLE_HIERARCHY[role] ?? 0) >= 80);
  if (isParentOrStudentOnly) {
    throw new BadRequestException('student_id is required');
  }
}

export const requireStudentId = requireStudentIdForNonStaff;
