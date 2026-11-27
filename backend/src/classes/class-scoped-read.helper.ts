import { Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { CLASS_WITH_TEACHER_INCLUDE } from './class-teacher-select';
import {
  assertClassSectionInOrganizationScope,
  classOrganizationWhere,
} from './class-organization-access.helper';

/**
 * INV-TENANCY-013: tenant + id + the caller's school predicate in one query.
 * A foreign-tenant, sibling-school or missing class is the same 404 — never a
 * 200 with a null body.
 */
export async function findScopedClass(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const found = await prisma.classes.findFirst({
    where: { id, tenant_id: tenantId, ...classOrganizationWhere(scope) },
    include: CLASS_WITH_TEACHER_INCLUDE,
  });
  if (!found) throw new NotFoundException('Class not found');
  return found;
}

export async function getScopedClassTimetable(
  prisma: PrismaService,
  sectionId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  await assertClassSectionInOrganizationScope(
    prisma,
    sectionId,
    tenantId,
    scope,
  );
  return prisma.timetable_entries.findMany({
    where: { class_section_id: sectionId, tenant_id: tenantId },
    take: 100,
    include: { subjects: { select: SUBJECT_APPLIED_SELECT } },
    orderBy: [{ day_of_week: 'asc' }, { start_time: 'asc' }],
  });
}

export async function getScopedClassSubjects(
  prisma: PrismaService,
  sectionId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  await assertClassSectionInOrganizationScope(
    prisma,
    sectionId,
    tenantId,
    scope,
  );
  return prisma.class_subjects.findMany({
    where: { class_section_id: sectionId, tenant_id: tenantId },
    take: 100,
    include: {
      subjects: {
        select: { id: true, name: true, code: true, category: true },
      },
      users: { select: { id: true, first_name: true, last_name: true } },
    },
    orderBy: { created_at: 'asc' },
  });
}

export async function getScopedClassStudentCount(
  prisma: PrismaService,
  logger: Logger,
  sectionId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  try {
    await assertClassSectionInOrganizationScope(
      prisma,
      sectionId,
      tenantId,
      scope,
    );
    return await prisma.student_enrollments.count({
      where: {
        class_section_id: sectionId,
        tenant_id: tenantId,
        deleted_at: null,
        status: { in: ENROLLED_STATUSES },
      },
    });
  } catch (error) {
    logger.error('Error counting students:', error);
    throw error;
  }
}
