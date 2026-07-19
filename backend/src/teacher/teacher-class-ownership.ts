import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TeacherCaller } from './teacher-caller';

/**
 * Object-level authorization for teacher CLASS reads (roster / enrollments /
 * student-count).
 *
 * The @Roles gate lets any TEACHER hit these endpoints but does NOT bind a
 * teacher to their own classes. Without this gate a teacher could enumerate
 * class_section_id UUIDs in their tenant and read every other class's roster
 * (student names + admission_number), raw enrollment rows, and headcount —
 * a cross-class IDOR. Privileged roles legitimately read any class and bypass;
 * a plain teacher must have a timetable_entries assignment for the class.
 * Mirrors the (class, subject) precedent in assessment-ownership /
 * GradesOwnershipService, gated at class granularity for these class-level reads.
 */

const PRIVILEGED_CLASS_READ_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
  'hod',
  'hod_tvet',
  'exam_officer',
];

function isPrivileged(roles?: string[]): boolean {
  return (roles ?? []).some((r) => PRIVILEGED_CLASS_READ_ROLES.includes(r));
}

/**
 * Throw unless `caller` may read the given class. `undefined` caller means an
 * internal/already-authorized call and is a no-op. Privileged roles bypass; a
 * plain teacher must teach the class (timetable_entries.teacher_id resolved
 * from their staff row).
 */
export async function assertCallerOwnsClass(
  prisma: PrismaService,
  classId: string,
  tenantId: string,
  caller?: TeacherCaller,
): Promise<void> {
  if (!caller || isPrivileged(caller.roles)) return;
  const staff = await prisma.staff.findFirst({
    where: { user_id: caller.userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (staff) {
    const owns = await prisma.timetable_entries.findFirst({
      where: {
        teacher_id: staff.id,
        tenant_id: tenantId,
        class_section_id: classId,
      },
      select: { id: true },
    });
    if (owns) return;
  }
  throw new ForbiddenException('You can only view a class you teach');
}

/**
 * Batch variant for the class student-count endpoint: return the subset of
 * `classIds` the caller may read instead of throwing. Privileged/internal
 * callers pass through unchanged; a plain teacher keeps only classes they
 * teach (timetable_entries assignment in THEIR tenant), so unowned and
 * cross-tenant ids are silently dropped — no cross-class IDOR oracle.
 */
export async function filterClassIdsToCallerOwned(
  prisma: PrismaService,
  classIds: string[],
  tenantId: string,
  caller?: TeacherCaller,
): Promise<string[]> {
  if (!caller || isPrivileged(caller.roles)) return classIds;
  const staff = await prisma.staff.findFirst({
    where: { user_id: caller.userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  if (!staff) return [];
  const owned = await prisma.timetable_entries.findMany({
    // prisma-scan-allow-unbounded: bounded by the in:classIds set (the caller's
    // request list, capped at @ArrayMaxSize(100) on ClassStudentCountsDto).
    where: {
      teacher_id: staff.id,
      tenant_id: tenantId,
      class_section_id: { in: classIds },
    },
    select: { class_section_id: true },
    distinct: ['class_section_id'],
  });
  const ownedIds = new Set(owned.map((o) => o.class_section_id));
  return classIds.filter((id) => ownedIds.has(id));
}
