import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Roles allowed to mark ANY class's attendance in the tenant. A plain teacher
// may only mark a class they are assigned to (mirrors GradesOwnershipService).
const PRIVILEGED_ATTENDANCE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'owner',
  'hod',
];

/**
 * Object-level authorization for bulk attendance marking. A plain TEACHER may
 * only mark attendance for a class they are ASSIGNED to — either a section's
 * class_teacher or a subject teacher in one of its sections. Privileged roles
 * bypass. Mirrors GradesOwnershipService.assertCanImport; without it any teacher
 * could overwrite another teacher's class and fire false parent absence alerts.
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
  const sections = await prisma.class_sections.findMany({
    where: { class_id: classId, tenant_id: tenantId },
    select: { id: true, class_teacher_id: true },
    take: 200,
  });
  if (sections.some((s) => s.class_teacher_id === userId)) return;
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
