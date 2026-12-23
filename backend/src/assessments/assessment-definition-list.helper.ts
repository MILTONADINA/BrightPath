import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import type { PrismaService } from '../prisma/prisma.service';
import type { AssessmentReadFilters } from './assessment-read.helper';

/**
 * FR-021: assessment definitions for the publication duties. The services of
 * draft, approve and publish accept a definition as an assessment, so the
 * lists those duties start from must show both kinds. Only the grant path
 * (schools of a live publication duty) reads definitions.
 */
const DEFINITIONS_CURSOR = 'definitions:';

const DEFINITION_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  component_key: true,
  subject_id: true,
  cohort_id: true,
  period_id: true,
  subjects: { select: { id: true, name: true, code: true } },
  classes: { select: { id: true, name: true } },
  terms: { select: { name: true, is_current: true } },
  assessment_definition_versions: {
    select: { max_score: true, weight: true, assessment_date: true },
    orderBy: { version: 'desc' },
    take: 1,
  },
} satisfies Prisma.assessment_definitionsSelect;

type Definition = Prisma.assessment_definitionsGetPayload<{
  select: typeof DEFINITION_SELECT;
}>;

/** A definition in the shape of a listed assessment. */
function toRow(definition: Definition) {
  const current = definition.assessment_definition_versions[0];
  return {
    id: definition.id,
    tenant_id: definition.tenant_id,
    organization_id: definition.organization_id,
    name: definition.component_key,
    type: 'definition',
    status: 'defined',
    subject_id: definition.subject_id,
    class_id: definition.cohort_id,
    class_section_id: null,
    term_id: definition.period_id,
    max_marks: current?.max_score?.toString() ?? null,
    weight: current?.weight?.toString() ?? null,
    due_date: current?.assessment_date ?? null,
    subjects: definition.subjects,
    classes: definition.classes,
    terms: definition.terms,
    courses: null,
    _count: { grades: 0 },
  };
}

function scope(tenantId: string, schoolIds: readonly string[]) {
  return {
    tenant_id: tenantId,
    organization_id: { in: [...schoolIds] },
    assessment_definition_versions: { some: {} },
  };
}

/** A definition has no status or free-form type, so those filters exclude it. */
function filtered(
  tenantId: string,
  schoolIds: readonly string[],
  filters: AssessmentReadFilters,
): Prisma.assessment_definitionsWhereInput | null {
  if (filters.status || filters.type) return null;
  return {
    ...scope(tenantId, schoolIds),
    ...(filters.classId ? { cohort_id: filters.classId } : {}),
    ...(filters.termId ? { period_id: filters.termId } : {}),
    ...(filters.subjectId ? { subject_id: filters.subjectId } : {}),
  };
}

/** The definition cursor's last id, or null when the cursor is the legacy one. */
function definitionsAfter(after?: string): string | null {
  if (!after?.startsWith(DEFINITIONS_CURSOR)) return null;
  const id = after.slice(DEFINITIONS_CURSOR.length);
  if (id !== '' && !isUUID(id)) throw new BadRequestException('Invalid cursor');
  return id;
}

interface LegacyPage<T> {
  data: T[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

/**
 * One list over two tables as two consecutive segments: the legacy rows by
 * their own cursor, then the definitions by an id keyset. Each table is paged
 * by its own query; nothing is filtered after it was paged.
 */
export async function withDefinitions<T>(
  prisma: PrismaService,
  tenantId: string,
  schoolIds: readonly string[],
  filters: AssessmentReadFilters,
  limit: number,
  legacyPage: (after?: string) => Promise<LegacyPage<T>>,
) {
  const where = filtered(tenantId, schoolIds, filters);
  const resumed = definitionsAfter(filters.after);
  // A definitions cursor still needs the legacy total, not its rows.
  const legacy = await legacyPage(resumed === null ? filters.after : undefined);
  const defined = where
    ? await prisma.assessment_definitions.count({ where })
    : 0;
  const total = legacy.meta.total + defined;
  const rows = resumed === null ? legacy.data : [];
  if (resumed === null && legacy.meta.hasMore) {
    return { data: rows, meta: { ...legacy.meta, total } };
  }

  const room = limit - rows.length;
  const next = where
    ? await prisma.assessment_definitions.findMany({
        where: { ...where, ...(resumed ? { id: { gt: resumed } } : {}) },
        select: DEFINITION_SELECT,
        orderBy: { id: 'asc' },
        take: room + 1,
      })
    : [];
  const page = next.slice(0, room);
  const hasMore = next.length > room;
  return {
    data: [...rows, ...page.map(toRow)],
    meta: {
      total,
      limit,
      hasMore,
      nextCursor: hasMore
        ? `${DEFINITIONS_CURSOR}${page.at(-1)?.id ?? resumed ?? ''}`
        : null,
    },
  };
}

/** One definition of the granted schools, for the approval screen's header. */
export async function findDefinitionDetail(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  schoolIds: readonly string[],
) {
  const definition = await prisma.assessment_definitions.findFirst({
    where: { id, ...scope(tenantId, schoolIds) },
    select: DEFINITION_SELECT,
  });
  if (!definition) return null;
  const { subjects, classes, terms, ...rest } = toRow(definition);
  // No statistics: they are computed from legacy grade rows only, and the
  // screen shows "N/A" rather than a figure that was never calculated.
  return {
    ...rest,
    class_name: classes?.name,
    subject_name: subjects?.name,
    term_name: terms?.name,
  };
}
