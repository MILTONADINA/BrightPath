import type { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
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
import {
  classTeacherNotFound,
  writeClassTeacher,
} from '../academic-versions/class-teacher-write.helper';

/** Sections of the granted schools, through their class or programme. */
function grantedSections(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.class_sectionsWhereInput {
  if (scope.tenantWide) return {};
  const school = {
    tenant_id: tenantId,
    organization_id: { in: [...scope.organizationIds] },
  };
  return {
    OR: [{ classes: { is: school } }, { programs: { is: school } }],
  };
}

/**
 * Grant-rewire review F4 and feature 31 FR-001.c: the caller's scope is the
 * granted leaf schools (SchoolCapabilityGuard, BP-ACADEMIC-ASSIGNMENT-001).
 * The section must be in one of them and the teacher must be eligible staff of
 * the section's own school.
 */
export async function assignExactClassTeacher(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  dto: StaffImportAssignClassTeacherDto,
  actorId: string,
): Promise<{ id: string }> {
  if (!scope.tenantWide && scope.organizationIds.length === 0) {
    throw classTeacherNotFound();
  }
  const section = await prisma.class_sections.findFirst({
    where: {
      id: dto.classSectionId,
      tenant_id: tenantId,
      is_active: true,
      ...grantedSections(tenantId, scope),
    },
    select: {
      id: true,
      classes: { select: { organization_id: true } },
      programs: { select: { organization_id: true } },
    },
  });
  const organizationId =
    section?.classes?.organization_id ?? section?.programs?.organization_id;
  if (!section || !organizationId) throw classTeacherNotFound();
  await writeClassTeacher(
    prisma,
    { tenantId, organizationId, actorId },
    section.id,
    { user_id: dto.teacherId },
  );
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
