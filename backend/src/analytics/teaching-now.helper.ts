import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Who teaches now (feature 63 Data Ownership, Scope): the class sections the
 * staff member teaches on the tenant-local day, as class teacher of an active
 * section, by a lesson of an active timetable in its effective window, or by a
 * class subject that has not ended (the predicates of
 * `loadEffectiveTeachingAssignments`). Null when a read passes `bound`, so a
 * caller refuses instead of answering from a partial list.
 */
export async function sectionsTaughtNow(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  bound: number,
): Promise<string[] | null> {
  const [staff, today] = await Promise.all([
    prisma.staff.findFirst({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        OR: [{ user_id: actorId }, { profile_id: actorId }],
      },
      select: { id: true },
    }),
    startOfTenantLocalDay(prisma, tenantId),
  ]);
  const notEnded = [{ effective_to: null }, { effective_to: { gte: today } }];
  const [homeroom, timetable, subject] = await Promise.all([
    staff
      ? prisma.class_sections.findMany({
          where: {
            tenant_id: tenantId,
            is_active: true,
            OR: [
              { class_teacher_id: staff.id },
              { classes: { is: { class_teacher_id: staff.id } } },
            ],
          },
          select: { id: true },
          take: bound + 1,
        })
      : [],
    staff
      ? prisma.timetable_entries.findMany({
          where: {
            tenant_id: tenantId,
            teacher_id: staff.id,
            timetables: {
              is: {
                tenant_id: tenantId,
                is_active: true,
                effective_from: { lte: today },
                OR: notEnded,
              },
            },
          },
          select: { class_section_id: true },
          distinct: ['class_section_id'],
          take: bound + 1,
        })
      : [],
    prisma.class_subjects.findMany({
      where: { tenant_id: tenantId, teacher_id: actorId, OR: notEnded },
      select: { class_section_id: true },
      distinct: ['class_section_id'],
      take: bound + 1,
    }),
  ]);
  if ([homeroom, timetable, subject].some((rows) => rows.length > bound)) {
    return null;
  }
  const ids = [
    ...homeroom.map((row) => row.id),
    ...timetable.map((row) => row.class_section_id),
    ...subject.map((row) => row.class_section_id),
  ];
  return [...new Set(ids.filter((id): id is string => Boolean(id)))];
}
