import { designationByGrade } from '../billing/subject-designation-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  academicNotFound,
  hasLiveSubjectCohortAssignment,
  keysetPage,
} from './academic-structure.helper';
import { assertSchoolInTenant } from './assessment-definition-persistence.helper';
import {
  isSchoolWideReader,
  type AssessmentReadActor,
} from './assessment-read-actor.helper';
import type {
  AcademicStructureAssignmentDto,
  AcademicStructureAssignmentHolderDto,
  AcademicStructureAssignmentHoldersQueryDto,
  AcademicStructureAssignmentListQueryDto,
} from './dto/academic-assessment-assignments.dto';
import {
  assigneesCountingAt,
  liveAssignmentOnly,
} from '../teacher/teaching-assignee.helper';

/**
 * BP-ASSESSMENT-DEFINE-001 US-02.2 read paths for the definition form.
 *
 * "Live assignment" is the same predicate the define/change commit checks
 * (hasLiveSubjectCohortAssignment): an ACTIVE class section of the cohort whose class belongs to
 * the school leaf, in the tenant. The pickers therefore offer only what the commit will accept.
 * Every query predicates tenant_id and the school organization_id (Prisma bypasses RLS); lists are
 * keyset pages of at most 100 rows.
 */

/** Upper bound on periods returned per page (terms of the academic years on the page). */
export const ASSIGNMENT_PERIOD_LIMIT = 200;

export async function listMyAssignments(
  prisma: PrismaService,
  query: AcademicStructureAssignmentListQueryDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  actor: AssessmentReadActor,
) {
  await assertSchoolInTenant(prisma, tenantId, query.organization_id, scope);
  const limit = query.limit ?? 25;
  const rows = await prisma.class_subjects.findMany({
    where: {
      tenant_id: tenantId,
      teacher_id: actor.actorId,
      ...(await liveAssignmentOnly(prisma, tenantId, actor.actorId)),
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
  const isCore = await designationByGrade(
    prisma,
    tenantId,
    query.organization_id,
    page.items.map((row) => row.class_sections.classes?.grade_level_id),
  );
  const items: AcademicStructureAssignmentDto[] = page.items.flatMap((row) => {
    const cohort = row.class_sections.classes;
    if (!row.class_sections.class_id || !cohort) return [];
    return [
      {
        assignment_id: row.id,
        subject_id: row.subject_id,
        subject_name: row.subjects.name,
        cohort_id: row.class_sections.class_id,
        cohort_name: cohort.name,
        ...isCore(cohort.grade_level_id, row.subjects.code),
        periods: terms
          .filter((term) => term.academic_year_id === cohort.academic_year_id)
          .map((term) => ({ id: term.id, name: term.name })),
      },
    ];
  });
  return { pagination: 'LIVE_KEYSET' as const, ...page, items };
}

export async function listAssignmentHolders(
  prisma: PrismaService,
  query: AcademicStructureAssignmentHoldersQueryDto,
  scope: ActorOrganizationScope | undefined,
  tenantId: string,
  actor: AssessmentReadActor,
) {
  await assertSchoolInTenant(prisma, tenantId, query.organization_id, scope);
  // A definer sees co-holders only of an assignment they hold themselves.
  if (
    !isSchoolWideReader(actor, query.organization_id) &&
    !(await hasLiveSubjectCohortAssignment(
      prisma,
      tenantId,
      actor.actorId,
      query.cohort_id,
      query.subject_id,
      query.organization_id,
      query.period_id,
    ))
  ) {
    throw academicNotFound();
  }
  const period = await prisma.terms.findFirst({
    where: { id: query.period_id, tenant_id: tenantId },
    select: { academic_year_id: true },
  });
  if (!period) throw academicNotFound();
  const limit = query.limit ?? 25;
  const rows = await prisma.class_subjects.findMany({
    where: {
      tenant_id: tenantId,
      subject_id: query.subject_id,
      teacher_id: { not: null },
      class_sections: {
        is_active: true,
        class_id: query.cohort_id,
        tenant_id: tenantId,
        classes: {
          organization_id: query.organization_id,
          tenant_id: tenantId,
          academic_year_id: period.academic_year_id,
        },
      },
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: {
      id: true,
      teacher_id: true,
      users: {
        select: { first_name: true, last_name: true, preferred_name: true },
      },
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const page = keysetPage(rows, limit, (row) => row.id);
  // Feature 31 FR-001: a stale assignment names no holder.
  const counting = await assigneesCountingAt(
    prisma,
    tenantId,
    query.organization_id,
    page.items.flatMap((row) => (row.teacher_id ? [row.teacher_id] : [])),
  );
  const seen = new Set<string>();
  const items: AcademicStructureAssignmentHolderDto[] = [];
  for (const row of page.items) {
    if (!row.teacher_id || seen.has(row.teacher_id)) continue;
    if (!counting.has(row.teacher_id)) continue;
    seen.add(row.teacher_id);
    const user = row.users;
    items.push({
      actor_id: row.teacher_id,
      display_name: user
        ? (user.preferred_name ?? `${user.first_name} ${user.last_name}`).trim()
        : 'Unnamed staff member',
    });
  }
  return { ...page, items };
}
