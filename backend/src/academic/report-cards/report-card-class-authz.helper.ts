import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { APP_ROLES, type AppRole } from '../../auth/app-roles';
import { PrismaService } from '../../prisma/prisma.service';

const TENANT_WIDE = new Set<AppRole>([
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
]);

/** Authorize bulk report-card access to one class-section roster. */
export async function assertReportCardClassAccess(
  prisma: PrismaService,
  tenantId: string,
  classSectionId: string,
  userId: string,
  roles: AppRole[],
): Promise<void> {
  const section = await prisma.class_sections.findFirst({
    where: { id: classSectionId, tenant_id: tenantId },
    select: { id: true, class_id: true, class_teacher_id: true },
  });
  if (!section) throw new NotFoundException('Class section not found');
  if (roles.some((role) => TENANT_WIDE.has(role))) return;
  if (!roles.includes(APP_ROLES.TEACHER)) {
    throw new ForbiddenException('You cannot access class report cards');
  }

  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      OR: [{ user_id: userId }, { profile_id: userId }],
    },
    select: { id: true },
  });
  if (staff && section.class_teacher_id === staff.id) return;
  const [parentClass, timetable, subject] = await Promise.all([
    staff && section.class_id
      ? prisma.classes.findFirst({
          where: { id: section.class_id, tenant_id: tenantId },
          select: { class_teacher_id: true },
        })
      : null,
    staff
      ? prisma.timetable_entries.findFirst({
          where: {
            tenant_id: tenantId,
            class_section_id: classSectionId,
            teacher_id: staff.id,
          },
          select: { id: true },
        })
      : null,
    prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        class_section_id: classSectionId,
        teacher_id: userId,
      },
      select: { id: true },
    }),
  ]);
  if (
    (staff && parentClass?.class_teacher_id === staff.id) ||
    timetable ||
    subject
  ) {
    return;
  }
  throw new ForbiddenException(
    'You can only access report cards for classes you teach',
  );
}
