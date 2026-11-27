import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  assertScopeCoversOrganization,
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import type { PrismaService } from '../prisma/prisma.service';
import { ACADEMIC_COURSE_MATERIAL_WRITE_ROLES } from './academic-course-material-policy.roles';
import type { AcademicCreateCourseMaterialDto } from './dto/course-material.dto';

export interface AcademicMaterialAnchors {
  materialOrganizationId: string;
  classOrganizationId: string | null;
  subjectOrganizationId: string | null;
}

/**
 * R67: tenant-validate the course/subject/class a material is anchored to, check the
 * caller's authority in the class school, and resolve the material's school.
 */
export async function resolveAcademicMaterialAnchors(
  prisma: PrismaService,
  tenantId: string,
  uploadedBy: string,
  dto: AcademicCreateCourseMaterialDto,
): Promise<AcademicMaterialAnchors> {
  let organizationId: string | undefined;
  let subjectOrganizationId: string | null = null;

  if (dto.course_id) {
    const course = await prisma.courses.findFirst({
      where: { id: dto.course_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
  }
  if (dto.subject_id) {
    const subject = await prisma.subjects.findFirst({
      where: { id: dto.subject_id, tenant_id: tenantId },
      select: {
        id: true,
        departments: { select: { organization_id: true } },
      },
    });
    if (!subject) {
      throw new NotFoundException('Subject not found');
    }
    subjectOrganizationId = subject.departments?.organization_id ?? null;
  }
  if (dto.class_id) {
    const klass = await prisma.classes.findFirst({
      where: { id: dto.class_id, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    });
    if (!klass) {
      throw new NotFoundException('Class not found');
    }
    const rows = roleRowsAuthorizingCapabilities(
      await resolveActorRoleRows(prisma, tenantId, uploadedBy),
      ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
    );
    if (rows.length === 0) {
      throw new ForbiddenException('No role row authorizes course materials');
    }
    assertScopeCoversOrganization(
      scopeFromRoleRows(rows),
      klass.organization_id,
      'the material school',
    );
    organizationId = klass.organization_id;
  }
  const materialOrganizationId =
    organizationId ??
    (await resolveActorCapabilityOrganizationId(
      prisma,
      tenantId,
      uploadedBy,
      ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
    ));
  return {
    materialOrganizationId,
    classOrganizationId: organizationId ?? null,
    subjectOrganizationId,
  };
}
