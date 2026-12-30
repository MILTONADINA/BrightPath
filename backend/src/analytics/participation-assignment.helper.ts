import type { PrismaService } from '../prisma/prisma.service';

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
        class_section_id: classSectionId,
      },
      select: { id: true },
    }),
  ]);
  return Boolean(homeroom ?? timetable ?? subject);
}

/**
 * The set form of `isStaffAssignedToSection`: every class section the staff
 * member is assigned to, by the same three relations. Null when a read passes
 * `bound`, so a caller refuses instead of answering from a partial list.
 */
export async function assignedSectionIds(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  bound: number,
): Promise<string[] | null> {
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
      ? prisma.class_sections.findMany({
          where: {
            tenant_id: tenantId,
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
          where: { tenant_id: tenantId, teacher_id: staff.id },
          select: { class_section_id: true },
          distinct: ['class_section_id'],
          take: bound + 1,
        })
      : [],
    prisma.class_subjects.findMany({
      where: { tenant_id: tenantId, teacher_id: actorId },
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
