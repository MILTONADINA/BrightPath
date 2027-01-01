import { loadDesignations } from '../billing/subject-designation-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { keysetPage } from './academic-structure.helper';
import { assertSchoolInTenant } from './assessment-definition-persistence.helper';
import { ASSIGNMENT_PERIOD_LIMIT } from './assessment-assignments-read.helper';
import type {
  AcademicStructureAssignmentListQueryDto,
  AcademicStructureSchoolAssignmentDto,
} from './dto/academic-assessment-assignments.dto';
import { assigneesCountingAt } from '../teacher/teaching-assignee.helper';

/**
 * BP-ASSESSMENT-DEFINE-001 (feature-02 FR-002, API table line 150 and the authorization
 * predicate at line 155): the school administrator defines assessments, so the definition
 * pickers need every LIVE subject/cohort assignment of the school leaf, not only the
 * caller's own (the administrator usually teaches nothing). "Live" is the same predicate
 * the define/change commit checks: an ACTIVE class section of the cohort, whose class is in
 * the school, held by a staff member. Every query predicates tenant_id and the school
 * organization_id (Prisma runs as service_role and bypasses RLS); the school must be one the
 * caller's BP-ASSESSMENT-DEFINE-001 grant covers. Keyset page, at most 100 rows.
 */
export async function listSchoolAssignments(
  prisma: PrismaService,
  query: AcademicStructureAssignmentListQueryDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
) {
  await assertSchoolInTenant(prisma, tenantId, query.organization_id, scope);
  const limit = query.limit ?? 25;
  const rows = await prisma.class_subjects.findMany({
    where: {
      tenant_id: tenantId,
      teacher_id: { not: null },
      class_sections: {
        is_active: true,
        tenant_id: tenantId,
        classes: {
          organization_id: query.organization_id,
          tenant_id: tenantId,
        },
      },
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: {
      id: true,
      subject_id: true,
      teacher_id: true,
      subjects: { select: { name: true, code: true } },
      class_sections: {
        select: {
          class_id: true,
          classes: {
            select: {
              name: true,
              academic_year_id: true,
              grade_level_id: true,
            },
          },
        },
      },
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = keysetPage(rows, limit, (row) => row.id);
  const yearIds = [
    ...new Set(
      page.items.flatMap((row) =>
        row.class_sections.classes
          ? [row.class_sections.classes.academic_year_id]
          : [],
      ),
    ),
  ];
  const terms =
    yearIds.length === 0
      ? []
      : await prisma.terms.findMany({
          where: {
            tenant_id: tenantId,
            academic_year_id: { in: yearIds },
            retired_at: null,
          },
          select: { id: true, name: true, academic_year_id: true },
          orderBy: [{ start_date: 'asc' }, { id: 'asc' }],
          take: ASSIGNMENT_PERIOD_LIMIT,
        });
  // STRUCT-SUBJ-009: core or optional for the class's grade level.
  const grades = new Map<string, Map<string, boolean>>();
  for (const row of page.items) {
    const grade = row.class_sections.classes?.grade_level_id;
    if (!grade || grades.has(grade)) continue;
    const read = await loadDesignations(
      prisma,
      tenantId,
      query.organization_id,
      { gradeLevelId: grade },
    );
    grades.set(grade, read.designations);
  }
  // Feature 31 FR-001: a stale assignment names no holder.
  const counting = await assigneesCountingAt(
    prisma,
    tenantId,
    query.organization_id,
    page.items.flatMap((row) => (row.teacher_id ? [row.teacher_id] : [])),
  );
  const items: AcademicStructureSchoolAssignmentDto[] = page.items.flatMap(
    (row) => {
      const cohort = row.class_sections.classes;
      if (!row.class_sections.class_id || !cohort || !row.teacher_id) return [];
      if (!counting.has(row.teacher_id)) return [];
      return [
        {
          assignment_id: row.id,
          subject_id: row.subject_id,
          subject_name: row.subjects.name,
          cohort_id: row.class_sections.class_id,
          cohort_name: cohort.name,
          holder_actor_id: row.teacher_id,
          is_core:
            grades.get(cohort.grade_level_id)?.get(row.subjects.code) ?? null,
          periods: terms
            .filter((term) => term.academic_year_id === cohort.academic_year_id)
            .map((term) => ({ id: term.id, name: term.name })),
        },
      ];
    },
  );
  return { ...page, items, pagination: 'LIVE_KEYSET' as const };
}
