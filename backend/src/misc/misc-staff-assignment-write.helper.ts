import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { classSectionOrganizationWhere } from '../timetable/timetable-organization-scope.helper';
import {
  departmentInOrganizationWhere,
  organizationOrLegacySchoolWhere,
} from './misc-staff-import-scope.helper';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEPARTMENTS_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  StaffImportAssignClassTeacherDto,
  StaffImportAssignHodDto,
} from './dto/misc-staff-import.dto';
import { resolveStaffImportTenant } from './misc-staff-import-tenant.helper';

/**
 * Grant-rewire review F4: the caller's scope is the granted leaf schools
 * (SchoolCapabilityGuard, BP-ACADEMIC-ASSIGNMENT-001). Both the teacher and
 * the class section must belong to one of them; a school-scoped grant never
 * reaches a sibling school's section or staff.
 */
export async function assignExactClassTeacher(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: StaffImportAssignClassTeacherDto,
): Promise<{ id: string } | null> {
  if (!scope.tenantWide && scope.organizationIds.length === 0) {
    throw new NotFoundException('Teacher not found in tenant');
  }
  const teacher = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: dto.teacherId,
      deleted_at: null,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: [...scope.organizationIds] } }),
    },
    select: { id: true },
  });
  if (!teacher) throw new NotFoundException('Teacher not found in tenant');
  const section = await prisma.class_sections.findFirst({
    where: {
      id: dto.classSectionId,
      tenant_id: tenantId,
      is_active: true,
      ...classSectionOrganizationWhere(scope),
    },
    select: { id: true },
  });
  if (!section) return null;
  await prisma.class_sections.update({
    where: { id: section.id, tenant_id: tenantId },
    data: { class_teacher_id: teacher.id },
  });
  return { id: section.id };
}

function previousDate(date: Date): Date {
  const prior = new Date(date);
  prior.setUTCDate(prior.getUTCDate() - 1);
  return prior;
}

/**
 * SEC-010 (AZ-004): both the staff member and the department must belong to a
 * school the caller holds authority in, and to the SAME school. The
 * department is resolved inside the staff member's school, so two schools that
 * both have a "Science" department never swap. Out of scope answers exactly
 * like an unknown id.
 */
export async function replaceDepartmentHod(
  prisma: PrismaService,
  userId: string,
  scope: ActorOrganizationScope,
  dto: StaffImportAssignHodDto,
): Promise<{ id: string } | null> {
  const { tenantId } = await resolveStaffImportTenant(prisma, userId);
  const staffRow = await prisma.staff.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: dto.hodId,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
    select: { id: true, organization_id: true },
  });
  if (!staffRow) throw new NotFoundException('Staff member not found');
  const department = await prisma.departments.findFirst({
    where: {
      tenant_id: tenantId,
      name: dto.departmentName,
      AND: [
        departmentInOrganizationWhere(staffRow.organization_id),
        organizationOrLegacySchoolWhere(scope),
      ],
    },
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
      where: { id: department.id, tenant_id: tenantId },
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
