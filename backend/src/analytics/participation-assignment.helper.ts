import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-011: a staff member is assigned to a class section when they are its
 * homeroom or class teacher, a timetable teacher, or a subject teacher. Only an
 * assignment current on the tenant-local day counts (BM-259), by the same
 * boundaries as `loadEffectiveTeachingAssignments`. Every query predicates
 * tenant_id; the caller predicates the school leaf.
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
  const today = await startOfTenantLocalDay(prisma, tenantId);
  const [homeroom, timetable, subject] = await Promise.all([
    staff
      ? prisma.class_sections.findFirst({
          where: {
            id: classSectionId,
            tenant_id: tenantId,
            is_active: true,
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
            timetables: {
              tenant_id: tenantId,
              is_active: true,
              effective_from: { lte: today },
              OR: [{ effective_to: null }, { effective_to: { gte: today } }],
            },
          },
          select: { id: true },
        })
      : null,
    prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        teacher_id: actorId,
        class_section_id: classSectionId,
        OR: [{ effective_to: null }, { effective_to: { gte: today } }],
      },
      select: { id: true },
    }),
  ]);
  return Boolean(homeroom ?? timetable ?? subject);
}
