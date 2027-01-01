import type { Db } from './institution-rules-scope.helper';
import {
  boundedLimit,
  idCursor,
  keysetPage,
} from './institution-rules-scope.helper';
import {
  departmentInSchool,
  programmeInSchool,
  programmeRefusals,
  type ProgrammeScope,
} from './academic-programme.helper';

/**
 * STRUCT-PROG-003/004: every read of programme content takes the version in
 * force: the highest published one whose effective_from has passed. A draft is
 * only ever reached through the publication that names it.
 */

export interface ProgrammePageQuery {
  limit?: number;
  cursor?: string;
}

const schoolOf = (scope: ProgrammeScope) => ({
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
});

/** The content in force for each of these programmes that has one. */
async function versionsInForce(
  db: Db,
  scope: ProgrammeScope,
  programmeIds: string[],
  at: Date,
) {
  const where = schoolOf(scope);
  const latest = await db.academic_programme_versions.groupBy({
    by: ['programme_id'],
    where: {
      ...where,
      programme_id: { in: programmeIds },
      effective_from: { lte: at },
    },
    _max: { version_no: true },
  });
  if (!latest.length) return new Map<string, never>();
  const versions = await db.academic_programme_versions.findMany({
    where: {
      ...where,
      OR: latest.map((row) => ({
        programme_id: row.programme_id,
        version_no: row._max.version_no ?? 0,
      })),
    },
    take: latest.length,
  });
  const drafts = await db.academic_programme_drafts.findMany({
    where: { ...where, id: { in: versions.map((v) => v.draft_id) } },
    take: versions.length,
  });
  const content = new Map(drafts.map((draft) => [draft.id, draft]));
  return new Map(
    versions.map((v) => [
      v.programme_id,
      { version_no: v.version_no, ...content.get(v.draft_id)! },
    ]),
  );
}

/**
 * The school's programmes by id. A programme with no version in force shows its
 * record as it is, with no version.
 */
export async function listProgrammes(
  db: Db,
  scope: ProgrammeScope,
  query: ProgrammePageQuery,
  at: Date = new Date(),
) {
  const limit = boundedLimit(query.limit);
  const after = idCursor(query.cursor);
  const records = await db.academic_programs.findMany({
    where: {
      tenant_id: scope.tenantId,
      academic_departments: departmentInSchool(scope),
      ...(after ? { id: { gt: after } } : {}),
    },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const inForce = await versionsInForce(
    db,
    scope,
    records.map((r) => r.id),
    at,
  );
  const items = records.map((record) => {
    const version = inForce.get(record.id);
    const source = version ?? record;
    return {
      id: record.id,
      department_id: record.department_id,
      code: record.code,
      name: source.name,
      program_type: source.program_type,
      duration_years: String(source.duration_years),
      total_credits: source.total_credits,
      description: source.description,
      requirements: source.requirements,
      is_offered: version ? version.is_offered : record.is_active,
      version_no: version?.version_no ?? null,
      effective_from: version?.effective_from.toISOString() ?? null,
    };
  });
  return {
    pagination: 'LIVE_KEYSET' as const,
    ...keysetPage(items, limit, (item) => item.id),
  };
}

/** Drafts of one school by id, each with its publication if any. */
export async function listProgrammeDrafts(
  db: Db,
  scope: ProgrammeScope,
  query: ProgrammePageQuery,
) {
  const limit = boundedLimit(query.limit);
  const after = idCursor(query.cursor);
  const where = schoolOf(scope);
  const rows = await db.academic_programme_drafts.findMany({
    where: { ...where, ...(after ? { id: { gt: after } } : {}) },
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const versions = await db.academic_programme_versions.findMany({
    where: { ...where, draft_id: { in: rows.map((row) => row.id) } },
    take: rows.length,
  });
  const published = new Map(versions.map((v) => [v.draft_id, v.version_no]));
  const page = keysetPage(
    rows.map((row) => ({
      ...row,
      published_version_no: published.get(row.id) ?? null,
    })),
    limit,
    (row) => row.id,
  );
  return { pagination: 'LIVE_KEYSET' as const, ...page };
}

/**
 * What the tertiary programme-version writer calls before it names a programme:
 * this school's programme, published, in force and offered.
 */
export async function requireOfferableProgramme(
  db: Db,
  scope: ProgrammeScope & { programmeId: string },
  at: Date = new Date(),
) {
  const record = await programmeInSchool(db, scope, scope.programmeId);
  if (!record) throw programmeRefusals.notFound();
  const version = (await versionsInForce(db, scope, [record.id], at)).get(
    record.id,
  );
  if (!version) throw programmeRefusals.notPublished();
  if (!version.is_offered) throw programmeRefusals.notOffered();
  return {
    academic_program_id: record.id,
    version_no: version.version_no,
    code: record.code,
    name: version.name,
  };
}
