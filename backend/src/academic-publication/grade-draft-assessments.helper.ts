import type { PrismaService } from '../prisma/prisma.service';
import {
  loadEffectiveTeachingAssignments,
  type EffectiveTeachingAssignment,
} from '../teacher/teacher-effective-assignment.helper';
import type { AcademicActor } from './academic-publication-actor.helper';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

export interface DraftAssessmentRow {
  id: string;
  name: string;
  subject_name: string;
  class_name: string;
  max_value: string | null;
}

/** Each class reference an assessment may name for one assignment. */
function targets(assignments: readonly EffectiveTeachingAssignment[]) {
  return assignments.flatMap((a) =>
    [a.classSectionId, a.parentClassId]
      .filter((classId): classId is string => Boolean(classId))
      .map((classId) => ({
        classId,
        subjectId: a.subjectId,
        subject_name: a.subject.name,
        class_name: a.classSection.name,
      })),
  );
}

/**
 * FR-023 (BP-GRADE-DRAFT-001): the assessments of the drafter's own current
 * assignments in the actor's school, the same relationship that draft and
 * submit enforce. Both kinds the draft routes accept are listed. Each table is
 * read by the same id keyset for limit + 1 rows, then the two pages are merged
 * by id, so a page is complete whichever table its rows come from.
 */
export async function readGradeDraftAssessments(
  prisma: PrismaService,
  actor: AcademicActor,
  query: { cursor?: string; limit?: number },
) {
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const mine = targets(
    await loadEffectiveTeachingAssignments(
      prisma,
      actor.tenantId,
      actor.actorId,
      { tenantWide: false, organizationIds: [actor.organizationId] },
    ),
  );
  const rows =
    mine.length === 0
      ? []
      : await assessmentRows(prisma, actor, mine, limit, query.cursor);
  const page = rows.slice(0, limit);
  return {
    items: page,
    pagination: 'LIVE_KEYSET' as const,
    next_cursor: rows.length > limit ? page[page.length - 1].id : null,
  };
}

async function assessmentRows(
  prisma: PrismaService,
  actor: AcademicActor,
  mine: ReturnType<typeof targets>,
  limit: number,
  cursor?: string,
): Promise<DraftAssessmentRow[]> {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const after = cursor ? { id: { gt: cursor } } : {};
  const label = (classId: string | null, subjectId: string | null) =>
    mine.find((t) => t.classId === classId && t.subjectId === subjectId)!;
  const [legacy, defined] = await Promise.all([
    prisma.assessments.findMany({
      where: {
        ...scope,
        ...after,
        deleted_at: null,
        OR: mine.map((t) => ({
          class_section_id: t.classId,
          subject_id: t.subjectId,
        })),
      },
      select: {
        id: true,
        name: true,
        class_section_id: true,
        subject_id: true,
        max_marks_exact: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    }),
    prisma.assessment_definitions.findMany({
      where: {
        ...scope,
        ...after,
        assessment_definition_versions: { some: {} },
        OR: mine.map((t) => ({
          cohort_id: t.classId,
          subject_id: t.subjectId,
        })),
      },
      select: {
        id: true,
        component_key: true,
        cohort_id: true,
        subject_id: true,
        assessment_definition_versions: {
          select: { max_score: true },
          orderBy: { version: 'desc' },
          take: 1,
        },
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    }),
  ]);
  const row = (
    id: string,
    name: string,
    classId: string | null,
    subjectId: string | null,
    max: { toString(): string } | null | undefined,
  ): DraftAssessmentRow => {
    const { subject_name, class_name } = label(classId, subjectId);
    return {
      id,
      name,
      subject_name,
      class_name,
      max_value: max?.toString() ?? null,
    };
  };
  return [
    ...legacy.map((a) =>
      row(a.id, a.name, a.class_section_id, a.subject_id, a.max_marks_exact),
    ),
    ...defined.map((d) =>
      row(
        d.id,
        d.component_key,
        d.cohort_id,
        d.subject_id,
        d.assessment_definition_versions[0]?.max_score,
      ),
    ),
  ]
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .slice(0, limit + 1);
}
