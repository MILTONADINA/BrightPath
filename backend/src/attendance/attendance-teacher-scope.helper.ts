import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../auth/app-roles';
import {
  resolveActorCapabilityOrganizationScope,
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';

/** Most staff rows one teacher id may match before the scope check fails closed. */
export const TEACHER_STAFF_MATCH_LIMIT = 10;

/**
 * INV-TENANCY-013: a teacher id that matches no staff row, matches a row in a
 * school no leadership row covers, or matches more rows than can be checked
 * answers one 404, so the dashboard never tells an existing colleague from a
 * missing id. A caller with no cross-teacher role stays 403 (authorization).
 */
export const ATTENDANCE_TEACHER_NOT_FOUND = 'Attendance teacher not found';

/**
 * Roles that legitimately need a cross-teacher view of attendance.
 *
 * This is NOT the same list as CROSS_TEACHER_DASHBOARD_ROLES (grades-teacher-resolver.service.ts)
 * (grades: admin, school_admin, principal, hod). The attendance list also
 * admits the school-leadership roles of INV-TENANCY-020 (deputy_principal,
 * senior_master) and hod_tvet, so a leadership row for those roles reads a
 * colleague's register in its own school.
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

/**
 * School scope for a teacher dashboard read (INV-TENANCY-021).
 *
 * Returns `null` for a tenant-wide caller (no school restriction), otherwise
 * the school ids the register aggregate must carry.
 *
 * A self-read is confined to the caller's own schools (the route scope).
 *
 * A cross-teacher read is decided by the caller's LEADERSHIP rows only
 * (ATTENDANCE_CROSS_TEACHER_ROLES). The route scope is built from every row
 * that authorizes the staff-read route, teacher rows included, so a principal
 * at A who also teaches at B arrives with {A, B}; that teacher row must not
 * admit a read of a school-B colleague. The target teacher's school must be
 * covered by a leadership row, and the aggregate is confined to those schools.
 */
export async function resolveAttendanceTeacherSchools(
  prisma: PrismaService,
  tenantId: string,
  callerUserId: string,
  teacherId: string,
  scope?: ActorOrganizationScope,
): Promise<string[] | null> {
  if (callerUserId === teacherId) {
    return !scope || scope.tenantWide ? null : scope.organizationIds;
  }
  const leadership = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    callerUserId,
    ATTENDANCE_CROSS_TEACHER_ROLES,
  );
  if (leadership.tenantWide) return null;
  // attendance_records.marked_by holds the USER id, so the target is matched
  // on user_id/profile_id rather than the staff primary key. profile_id is not
  // unique, so every matching row must be inside the caller's leadership
  // schools (fail closed) rather than whichever row a findFirst returns.
  const targets = await prisma.staff.findMany({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: teacherId }, { profile_id: teacherId }],
    },
    select: { organization_id: true },
    // Bounded, and still fail closed: more matches than the limit means the
    // set cannot be checked in full, so the read is refused.
    take: TEACHER_STAFF_MATCH_LIMIT + 1,
  });
  const covered =
    targets.length > 0 &&
    targets.length <= TEACHER_STAFF_MATCH_LIMIT &&
    targets.every((target) =>
      scopeCoversOrganization(leadership, target.organization_id),
    );
  if (!covered) throw new NotFoundException(ATTENDANCE_TEACHER_NOT_FOUND);
  return leadership.organizationIds;
}
