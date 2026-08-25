import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEPARTMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  StaffImportAssignClassTeacherDto,
  StaffImportAssignHodDto,
} from './dto/misc-staff-import.dto';
import { resolveStaffImportTenant } from './misc-staff-import-tenant.helper';

export async function assignExactClassTeacher(
  prisma: PrismaService,
  userId: string,
  dto: StaffImportAssignClassTeacherDto,
): Promise<{ id: string } | null> {
  const { tenantId } = await resolveStaffImportTenant(prisma, userId);
  const teacher = await prisma.staff.findFirst({
    where: { tenant_id: tenantId, user_id: dto.teacherId, deleted_at: null },
    select: { id: true },
  });
  if (!teacher) throw new NotFoundException('Teacher not found in tenant');
  const section = await prisma.class_sections.findFirst({
    where: { id: dto.classSectionId, tenant_id: tenantId, is_active: true },
    select: { id: true },
  });
  if (!section) return null;
  await prisma.class_sections.update({
    where: { id: section.id },
    data: { class_teacher_id: teacher.id },
  });
  return { id: section.id };
}

function previousDate(date: Date): Date {
  const prior = new Date(date);
  prior.setUTCDate(prior.getUTCDate() - 1);
  return prior;
}

export async function replaceDepartmentHod(
  prisma: PrismaService,
  userId: string,
  dto: StaffImportAssignHodDto,
): Promise<{ id: string } | null> {
  const { tenantId } = await resolveStaffImportTenant(prisma, userId);
  const staffRow = await prisma.staff.findFirst({
    where: { tenant_id: tenantId, user_id: dto.hodId, deleted_at: null },
    select: { id: true },
  });
  if (!staffRow) throw new NotFoundException('Staff member not found');
  const department = await prisma.departments.findFirst({
    where: { tenant_id: tenantId, name: dto.departmentName },
    select: { id: true },
  });
  if (!department) return null;
  const startDate = new Date(await resolveTenantLocalDate(prisma, tenantId));
  const [, , assignment] = await prisma.$transaction([
    prisma.hod_assignments.updateMany({
      where: {
        tenant_id: tenantId,
        department_id: department.id,
        user_id: { not: dto.hodId },
        OR: [{ end_date: null }, { end_date: { gte: startDate } }],
      },
      data: { end_date: previousDate(startDate) },
    }),
    prisma.departments.update({
      where: { id: department.id },
      data: { head_of_department_id: staffRow.id },
      omit: DEPARTMENTS_UNAPPLIED_OMIT,
    }),
    prisma.hod_assignments.upsert({
      where: {
        department_id_user_id_start_date: {
          department_id: department.id,
          user_id: dto.hodId,
          start_date: startDate,
        },
      },
      create: {
        tenant_id: tenantId,
        department_id: department.id,
        user_id: dto.hodId,
        start_date: startDate,
        is_acting: false,
      },
      update: { end_date: null, is_acting: false },
      select: { id: true },
    }),
  ]);
  return { id: assignment.id };
}
