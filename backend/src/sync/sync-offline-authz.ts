import { UserRole } from '../auth/roles.decorator';
import { type AppRole } from '../auth/app-roles';
import { expandSyncRoles } from './sync-role-expansion.helper';

/** Tables the offline pack may pull (closed list; anything else is skipped). */
export const ALLOWED_READ_TABLES = [
  'students',
  'classes',
  'subjects',
  'staff',
] as const;
export type AllowedReadTable = (typeof ALLOWED_READ_TABLES)[number];

/**
 * SECURITY (rbac-gaps / sync-push-authz): the offline pack must mirror the
 * authorization of the ONLINE list endpoints, not bypass it. The student
 * roster (GET /students) is staff-only and the staff directory (GET /staff)
 * is ADMIN-only. Without a per-table gate, a STUDENT/PARENT could POST
 * {"tables":["students","staff"]} and enumerate the whole tenant.
 *
 * - STUDENT_ROSTER_ROLES mirrors students.controller @Get() @Roles(...).
 * - STAFF_ROSTER_ROLES mirrors staff.controller @Get() @Roles(ADMIN).
 * 'classes' and 'subjects' remain broadly readable (timetable reference).
 */
export const STUDENT_ROSTER_ROLES: readonly AppRole[] = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.FINANCE,
  UserRole.NURSE,
  UserRole.COUNSELOR,
  UserRole.PRINCIPAL,
];

export const STAFF_ROSTER_ROLES: readonly AppRole[] = [UserRole.ADMIN];

/**
 * Returns true when the caller's roles permit pulling the given table in the
 * offline pack. Roster tables (students/staff) are gated to the same roles the
 * online list endpoints allow; non-roster allowed tables are broadly readable.
 *
 * A caller without the required role gets the table omitted from the pack —
 * matching the REST authorization the online endpoints enforce.
 */
export function canReadOfflineTable(
  table: string,
  userRoles: readonly AppRole[],
): boolean {
  // RolesGuard authorizes routes against implied roles but deliberately leaves
  // req.userRoles unexpanded. Mirror that same decision here so an assigned
  // class_teacher retains the teacher roster access the online route grants.
  const effectiveRoles = expandSyncRoles([...userRoles]) as AppRole[];
  if (table === 'students') {
    return effectiveRoles.some((r) => STUDENT_ROSTER_ROLES.includes(r));
  }
  if (table === 'staff') {
    return effectiveRoles.some((r) => STAFF_ROSTER_ROLES.includes(r));
  }
  return true;
}
