import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { ListSubjectCatalogueDto } from './dto/subject-catalogue.dto';
import { cohortChoices, cohortNames } from './subject-catalogue-cohort.helper';
import { subjectScope } from './subject-catalogue.helper';

/** Drafts of one school, newest first, each with its publication if any. */
export async function listDesignations(
  prisma: PrismaService,
  tenantId: string,
  query: ListSubjectCatalogueDto,
) {
  const scope = {
    tenant_id: tenantId,
    organization_id: query.organization_id,
  };
  const limit = query.limit ?? 25;
  const [rows, total] = await Promise.all([
    prisma.subject_catalogue_drafts.findMany({
      where: scope,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
      take: limit + 1,
    }),
    prisma.subject_catalogue_drafts.count({ where: scope }),
  ]);
  const { data, meta } = toCursorPage(rows, limit, total);
  const versions = await prisma.subject_catalogue_versions.findMany({
    where: { ...scope, draft_id: { in: data.map((row) => row.id) } },
    take: data.length,
  });
  const published = new Map(versions.map((v) => [v.draft_id, v.version_no]));
  // STRUCT-SUBJ-005: the old /academic/subjects picker requires role labels.
  // Only the tenant's active codes are valid inputs to draft().
  const choices = query.cursor
    ? []
    : await prisma.subjects.findMany({
        where: subjectScope(tenantId, query.organization_id),
        select: { code: true, name: true },
        orderBy: { code: 'asc' },
        take: 101,
      });
  const picker = query.choices
    ? await cohortChoices(
        prisma,
        tenantId,
        query.organization_id,
        query.choices,
        query.choices_after,
      )
    : {};
  // STRUCT-SUBJ-011: the publisher reviews the cohort by its name.
  const cohorts = await cohortNames(
    prisma,
    tenantId,
    query.organization_id,
    data,
  );
  return {
    ...picker,
    pagination: 'LIVE_KEYSET' as const,
    subjects: choices.length > 100 ? [] : choices,
    subjectsOverflow: choices.length > 100,
    data: data.map((row) => ({
      ...row,
      published_version: published.get(row.id) ?? null,
      cohort_name:
        cohorts.get(row.grade_level_id ?? row.program_id ?? '') ?? null,
    })),
    meta,
  };
}
