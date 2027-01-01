import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { normalizeRole } from '../auth/app-roles';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ATTENDANCE_WRITE_ROLES } from './attendance-access';
import type { SchoolCapabilityGrant } from '../auth/role-grants/school-capability-grants.helper';
import {
  captureCoversSchool,
  captureGrantsAt,
  requireAttendanceCaptureGrants,
} from './attendance-capture-grant.helper';
import {
  liveAssignmentOnly,
  type AssignmentReaderClient,
} from '../teacher/teaching-assignee.helper';

type AttendanceClassScopeReader = Pick<
  PrismaService,
  'classes' | 'staff' | 'class_sections' | 'class_subjects' | 'tenants'
> &
  AssignmentReaderClient;

/** Denial messages for a class the caller cannot see in their school scope. */
export const ATTENDANCE_CLASS_SCOPE_UNRESOLVED =
  'Attendance class scope cannot be resolved';
export const ATTENDANCE_SCHOOL_SCOPE_DENIED =
  'No role row authorizes attendance in this school';

// Roles allowed to mark ANY class's attendance in the tenant. A plain teacher
// may only mark a class they are assigned to (mirrors GradesOwnershipService).
// R76: `hod` intentionally removed — attendance is class-based (no clean
// subject→department mapping), and a department head has no inherent teaching
// relationship to an arbitrary class. A plain HOD now falls through to the
// class-assignment check below: if they teach/homeroom the class they pass,
// otherwise they are denied like any other teacher. (An HOD who is also an
// admin/principal still bypasses via those roles.)
const PRIVILEGED_ATTENDANCE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'org_admin',
  'platform_admin',
];

/**
 * Object-level authorization for bulk attendance marking. A plain TEACHER may
 * only mark attendance for a class they are ASSIGNED to — either the class's
 * staff-backed homeroom teacher, a legacy section's staff-backed class teacher,
 * or a subject teacher in one of its sections. Privileged roles bypass. A
 * successful external check returns the class's canonical organization for
 * organization-scoped side effects.
 */
async function resolveAuthorizedAttendanceClassOrganizationFromRows(
  prisma: AttendanceClassScopeReader,
  userId: string,
  classId: string,
  tenantId: string,
  roleRows: readonly ActorRoleRow[],
  roles?: string[],
  // FR-002: the caller's BP-ATTENDANCE-CAPTURE-001 grants (write paths);
  // absent on the read-only listing, which keeps its role-row answer.
  captureGrants?: readonly SchoolCapabilityGrant[],
): Promise<string> {
  const assignedClass = await prisma.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { class_teacher_id: true, organization_id: true },
  });
  if (!assignedClass) {
    throw new ForbiddenException(ATTENDANCE_CLASS_SCOPE_UNRESOLVED);
  }
  // The grant must be held in THIS class's school; a grant elsewhere answers
  // like a role row elsewhere.
  const granted = captureGrants
    ? captureGrantsAt(captureGrants, assignedClass.organization_id)
    : undefined;
  if (granted && granted.length === 0) {
    throw new ForbiddenException(ATTENDANCE_SCHOOL_SCOPE_DENIED);
  }
  const requested = new Set(
    (roles ?? [])
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
  const effectiveRoles = rolesEffectiveInOrganization(
    roleRowsAuthorizingCapabilities(roleRows, [
      ...ATTENDANCE_WRITE_ROLES,
      ...PRIVILEGED_ATTENDANCE_ROLES,
    ]),
    assignedClass.organization_id,
  )
    .map((role) => normalizeRole(role))
    .filter(
      (role): role is NonNullable<typeof role> =>
        role !== null && (requested.size === 0 || requested.has(role)),
    );
  // A privileged role row no longer bypasses the assignment by its label: on
  // a write it does only where a school-wide capture grant backs it.
  if (
    effectiveRoles.some((role) => PRIVILEGED_ATTENDANCE_ROLES.includes(role)) &&
    (!granted || captureCoversSchool(granted))
  ) {
    return assignedClass.organization_id;
  }
  if (effectiveRoles.length === 0) {
    throw new ForbiddenException(ATTENDANCE_SCHOOL_SCOPE_DENIED);
  }
  return assignedSchool(prisma, userId, classId, tenantId, assignedClass);
}

/** Grant-only capture has no privileged-role shortcut. */
export async function assignedCaptureSchool(
  prisma: Prisma.TransactionClient,
  userId: string,
  classId: string,
  tenantId: string,
  school: string,
): Promise<string> {
  const grants = await requireAttendanceCaptureGrants(prisma, userId, tenantId);
  if (!captureGrantsAt(grants, school).length)
    throw new ForbiddenException(ATTENDANCE_SCHOOL_SCOPE_DENIED);
  const row = await prisma.classes.findFirst({
    where: { id: classId, tenant_id: tenantId, organization_id: school },
    select: { class_teacher_id: true, organization_id: true },
  });
  if (!row) throw new ForbiddenException(ATTENDANCE_SCHOOL_SCOPE_DENIED);
  return assignedSchool(prisma, userId, classId, tenantId, row);
}

async function assignedSchool(
  prisma: AttendanceClassScopeReader,
  userId: string,
  classId: string,
  tenantId: string,
  assignedClass: { class_teacher_id: string | null; organization_id: string },
): Promise<string> {
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: assignedClass.organization_id,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });
  if (staff && assignedClass?.class_teacher_id === staff.id) {
    return assignedClass.organization_id;
  }
  if (staff) {
    const assignedSections = await prisma.class_sections.findMany({
      // INV-TRUTH-004: class_teacher_id is part of the database predicate, so
      // take:1 caps the FINAL matching set instead of hiding a later assigned
      // section inside an arbitrary 200-section prefix.
      where: {
        class_id: classId,
        tenant_id: tenantId,
        class_teacher_id: staff.id,
      },
      select: { id: true },
      take: 1,
    });
    if (assignedSections.length > 0) return assignedClass.organization_id;
  }
  // Feature 31 FR-002: an assignment past its effective_to authorizes nothing
  // (inclusive on the last day, the boundary of the shared assignment read).
  const today = await startOfTenantLocalDay(prisma, tenantId);
  const teaches = await prisma.class_subjects.findFirst({
    // INV-TRUTH-004: traverse the section relation in SQL; resolving a capped
    // section-id list first could omit the teacher's actual subject assignment.
    where: {
      tenant_id: tenantId,
      teacher_id: userId,
      ...(await liveAssignmentOnly(prisma, tenantId, userId)),
      class_sections: { class_id: classId, tenant_id: tenantId },
      OR: [{ effective_to: null }, { effective_to: { gte: today } }],
    },
    select: { id: true },
  });
  if (!teaches) {
    throw new ForbiddenException(
      'You can only mark attendance for a class you are assigned to',
    );
  }
  return assignedClass.organization_id;
}

/** Resolve mark authority from an already-bound RolesGuard snapshot. */
export function resolveAttendanceClassOrganizationFromSnapshot(
  prisma: AttendanceClassScopeReader,
  userId: string,
  classId: string,
  tenantId: string,
  roleRows: readonly ActorRoleRow[],
  roles?: string[],
  captureGrants?: readonly SchoolCapabilityGrant[],
): Promise<string> {
  return resolveAuthorizedAttendanceClassOrganizationFromRows(
    prisma,
    userId,
    classId,
    tenantId,
    roleRows,
    roles,
    captureGrants,
  );
}

export async function resolveAuthorizedAttendanceClassOrganization(
  prisma: Prisma.TransactionClient,
  userId: string,
  classId: string,
  tenantId: string,
  roles?: string[],
): Promise<string | undefined> {
  // Internal reconciliation callers may already hold a database transaction;
  // every HTTP route supplies a caller id and therefore takes the scoped path.
  if (!userId) return;
  // FR-002: every write that reaches here (the legacy /attendance write
  // routes and every sync attendance path) needs the capture grant first,
  // before the class is read (attendance-capture-grant.helper).
  const captureGrants = await requireAttendanceCaptureGrants(
    prisma,
    userId,
    tenantId,
  );
  return resolveAuthorizedAttendanceClassOrganizationFromRows(
    prisma,
    userId,
    classId,
    tenantId,
    await resolveActorRoleRows(prisma, tenantId, userId),
    roles,
    captureGrants,
  );
}

/** Preserve the assertion-only contract used by all non-publishing callers. */
export async function assertCanMarkClass(
  prisma: Prisma.TransactionClient,
  userId: string,
  classId: string,
  tenantId: string,
  roles?: string[],
): Promise<void> {
  await resolveAuthorizedAttendanceClassOrganization(
    prisma,
    userId,
    classId,
    tenantId,
    roles,
  );
}
