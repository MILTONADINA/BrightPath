import { loadDesignations } from '../billing/subject-designation-read.helper';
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
import { assigneesCountingAt } from '../teacher/teaching-assignee.helper';

/**
 * INV-TENANCY-013: tenant + id + the caller's school predicate in one query.
 * A foreign-tenant, sibling-school or missing class is the same 404 — never a
 * 200 with a null body.
 */
import { HELD_CLASS_SELECT } from '../common/school-holder-list-door';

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

/** The school-grant door's class read: named columns of a granted school only. */
export async function findHeldClass(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  held: string[],
) {
  const found = await prisma.classes.findFirst({
    where: { id, tenant_id: tenantId, organization_id: { in: held } },
    select: HELD_CLASS_SELECT,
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
  const rows = await prisma.class_subjects.findMany({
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
  const named = await withoutStaleTeachers(prisma, sectionId, tenantId, rows);
  return withDesignation(prisma, sectionId, tenantId, named);
}

/** STRUCT-SUBJ-009: each subject of the class says whether it is core. */
async function withDesignation<T extends { subjects: { code: string } | null }>(
  prisma: PrismaService,
  sectionId: string,
  tenantId: string,
  rows: T[],
) {
  if (rows.length === 0) return rows;
  const section = await prisma.class_sections.findFirst({
    where: { id: sectionId, tenant_id: tenantId },
    select: {
      program_id: true,
      classes: { select: { organization_id: true, grade_level_id: true } },
      programs: { select: { organization_id: true } },
    },
  });
  const school =
    section?.classes?.organization_id ?? section?.programs?.organization_id;
  if (!school) return rows;
  const { designations } = await loadDesignations(prisma, tenantId, school, {
    gradeLevelId: section?.classes?.grade_level_id,
    programId: section?.program_id,
  });
  // A school that published nothing gets the rows as they were.
  if (designations.size === 0) return rows;
  // A code with no published record says nothing here.
  return rows.map((row) => ({
    ...row,
    is_core: designations.get(row.subjects?.code ?? '') ?? null,
  }));
}

/** Feature 31 FR-001: the subject stays, a stale teacher is not named. */
async function withoutStaleTeachers<
  T extends { teacher_id: string | null; users: unknown },
>(prisma: PrismaService, sectionId: string, tenantId: string, rows: T[]) {
  const teacherIds = rows.flatMap((row) =>
    row.teacher_id ? [row.teacher_id] : [],
  );
  if (teacherIds.length === 0) return rows;
  const section = await prisma.class_sections.findFirst({
    where: { id: sectionId, tenant_id: tenantId },
    select: {
      classes: { select: { organization_id: true } },
      programs: { select: { organization_id: true } },
    },
  });
  const school =
    section?.classes?.organization_id ?? section?.programs?.organization_id;
  const counting = await assigneesCountingAt(
    prisma,
    tenantId,
    school ?? '',
    teacherIds,
  );
  return rows.map((row) =>
    row.teacher_id && !counting.has(row.teacher_id)
      ? { ...row, teacher_id: null, users: null }
      : row,
  );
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
