import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
  if ((roles ?? []).some((r) => PRIVILEGED_ATTENDANCE_ROLES.includes(r))) {
    return;
  }
  const [staff, assignedClass, sections] = await Promise.all([
    prisma.staff.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        OR: [{ user_id: userId }, { profile_id: userId }],
      },
      select: { id: true },
    }),
    prisma.classes.findFirst({
      where: { id: classId, tenant_id: tenantId },
      select: { class_teacher_id: true },
    }),
    prisma.class_sections.findMany({
      where: { class_id: classId, tenant_id: tenantId },
      select: { id: true, class_teacher_id: true },
      take: 200,
    }),
  ]);
  if (
    staff &&
    (assignedClass?.class_teacher_id === staff.id ||
      sections.some((section) => section.class_teacher_id === staff.id))
  ) {
    return;
  }
  const sectionIds = sections.map((s) => s.id);
  const teaches = sectionIds.length
    ? await prisma.class_subjects.findFirst({
        where: {
          tenant_id: tenantId,
          class_section_id: { in: sectionIds },
          teacher_id: userId,
        },
        select: { id: true },
      })
    : null;
  if (!teaches) {
    throw new ForbiddenException(
      'You can only mark attendance for a class you are assigned to',
    );
  }
}
