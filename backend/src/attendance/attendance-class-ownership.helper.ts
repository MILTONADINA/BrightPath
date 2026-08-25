import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  rolesEffectiveInOrganization,
} from '../common/organization-scope.helper';
import { normalizeRole } from '../auth/app-roles';
import { ATTENDANCE_WRITE_ROLES } from './attendance-access';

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
 * or a subject teacher in one of its sections. Privileged roles bypass.
 */
export async function assertCanMarkClass(
  prisma: PrismaService,
  userId: string,
  classId: string,
  tenantId: string,
  roles?: string[],
): Promise<void> {
  // Internal reconciliation callers may already hold a database transaction;
  // every HTTP route supplies a caller id and therefore takes the scoped path.
  if (!userId) return;
  const assignedClass = await prisma.classes.findFirst({
    where: { id: classId, tenant_id: tenantId },
    select: { class_teacher_id: true, organization_id: true },
  });
  if (!assignedClass) {
    throw new ForbiddenException('Attendance class scope cannot be resolved');
  }
  const requested = new Set(
    (roles ?? [])
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  );
  const effectiveRoles = rolesEffectiveInOrganization(
    roleRowsAuthorizingCapabilities(
      await resolveActorRoleRows(prisma, tenantId, userId),
      [...ATTENDANCE_WRITE_ROLES, ...PRIVILEGED_ATTENDANCE_ROLES],
    ),
    assignedClass.organization_id,
  )
    .map((role) => normalizeRole(role))
    .filter(
      (role): role is NonNullable<typeof role> =>
        role !== null && (requested.size === 0 || requested.has(role)),
    );
  if (
    effectiveRoles.some((role) => PRIVILEGED_ATTENDANCE_ROLES.includes(role))
  ) {
    return;
  }
  if (effectiveRoles.length === 0) {
    throw new ForbiddenException(
      'No role row authorizes attendance in this school',
    );
  }
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });
  if (staff && assignedClass?.class_teacher_id === staff.id) {
    return;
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
    if (assignedSections.length > 0) return;
  }
  const teaches = await prisma.class_subjects.findFirst({
    // INV-TRUTH-004: traverse the section relation in SQL; resolving a capped
    // section-id list first could omit the teacher's actual subject assignment.
    where: {
      tenant_id: tenantId,
      teacher_id: userId,
      class_sections: { class_id: classId, tenant_id: tenantId },
    },
    select: { id: true },
  });
  if (!teaches) {
    throw new ForbiddenException(
      'You can only mark attendance for a class you are assigned to',
    );
  }
}
