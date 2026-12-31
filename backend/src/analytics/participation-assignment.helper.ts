import type { PrismaService } from '../prisma/prisma.service';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

/**
 * FR-011: a staff member is assigned to a class section when they are its
 * homeroom or class teacher, a timetable teacher, or a subject teacher. Every
 * query predicates tenant_id; the caller predicates the school leaf.
 */
export async function isStaffAssignedToSection(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  classSectionId: string,
): Promise<boolean> {
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: actorId }, { profile_id: actorId }],
    },
    select: { id: true },
  });
  const [homeroom, timetable, subject] = await Promise.all([
    staff
      ? prisma.class_sections.findFirst({
          where: {
            id: classSectionId,
            tenant_id: tenantId,
            OR: [
              { class_teacher_id: staff.id },
              { classes: { is: { class_teacher_id: staff.id } } },
            ],
          },
          select: { id: true },
        })
      : null,
    staff
      ? prisma.timetable_entries.findFirst({
          where: {
            tenant_id: tenantId,
            teacher_id: staff.id,
            class_section_id: classSectionId,
          },
          select: { id: true },
        })
      : null,
    prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        teacher_id: actorId,
        ...(await liveAssignmentOnly(prisma, tenantId, actorId)),
        class_section_id: classSectionId,
      },
      select: { id: true },
    }),
  ]);
  return Boolean(homeroom ?? timetable ?? subject);
}
