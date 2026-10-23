import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  roleRowsAuthorizingCapabilities,
  resolveActorRoleRows,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { ACADEMIC_COURSE_MATERIAL_WRITE_ROLES } from './academic-course-material-policy.roles';

interface MaterialTargetRefs {
  course_id?: string | null;
  subject_id?: string | null;
  class_id?: string | null;
}

/**
 * Validate every caller-chosen reference of a course-material create against
 * the JWT tenant AND the caller's school scope (Prisma bypasses RLS, so a
 * tenant-only check lets a one-school author attach to another school's
 * class or department-bound subject). Returns the target school, or
 * undefined when the target is tenant-wide (course only / no reference).
 */
export async function resolveMaterialTargetOrganization(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  refs: MaterialTargetRefs,
): Promise<string | undefined> {
  if (refs.course_id) {
    const course = await prisma.courses.findFirst({
      where: { id: refs.course_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!course) throw new NotFoundException('Course not found');
  }
  let subjectOrganization: string | null = null;
  if (refs.subject_id) {
    const subject = await prisma.subjects.findFirst({
      where: { id: refs.subject_id, tenant_id: tenantId },
      select: { id: true, departments: { select: { organization_id: true } } },
    });
    if (!subject) throw new NotFoundException('Subject not found');
    subjectOrganization = subject.departments?.organization_id ?? null;
  }
  let classOrganization: string | null = null;
  if (refs.class_id) {
    const klass = await prisma.classes.findFirst({
      where: { id: refs.class_id, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    });
    if (!klass) throw new NotFoundException('Class not found');
    classOrganization = klass.organization_id;
  }
  if (
    classOrganization &&
    subjectOrganization &&
    classOrganization !== subjectOrganization
  ) {
    throw new BadRequestException(
      'The referenced class and subject belong to different schools',
    );
  }
  const organizationId = classOrganization ?? subjectOrganization;
  if (!organizationId) return undefined;
  const rows = roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, actorId),
    ACADEMIC_COURSE_MATERIAL_WRITE_ROLES,
  );
  if (rows.length === 0) {
    throw new ForbiddenException('No role row authorizes course materials');
  }
  assertScopeCoversOrganization(
    scopeFromRoleRows(rows),
    organizationId,
    'the material school',
  );
  return organizationId;
}
