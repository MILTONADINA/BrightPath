import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../../common/complete-read.helper';
import { UNIVERSITY_READ_BUDGET } from '../university-catalogue-reads.helper';
import { refuse, type QualificationScope } from './qualification-contract';
import { requireProgramme } from './qualification-scope.helper';

type Tx = Prisma.TransactionClient;

export interface PublishedRule {
  id: string;
  course_key: string;
  version: number;
  prerequisites: string[];
}

interface PublishedCatalogue {
  /** Null: an older programme version that names no academic programme. */
  programmes: Array<{ programmeId: string | null; courses: string[] }>;
  rules: PublishedRule[];
}

function reviewedKeys(manifest: Prisma.JsonValue[], kind: string): string[] {
  return manifest.flatMap((item) =>
    item &&
    typeof item === 'object' &&
    !Array.isArray(item) &&
    item.kind === kind &&
    item.reviewed === true &&
    typeof item.id === 'string'
      ? [item.id]
      : [],
  );
}

function latestBy<T extends { version: number }>(
  rows: T[],
  keyOf: (row: T) => string,
): T[] {
  const latest = new Map<string, T>();
  for (const row of rows) {
    if ((latest.get(keyOf(row))?.version ?? 0) < row.version)
      latest.set(keyOf(row), row);
  }
  return [...latest.values()];
}

/** The programmes and course rules of the school's newest catalogue publication. */
async function publishedCatalogue(
  tx: Tx,
  scope: QualificationScope,
): Promise<PublishedCatalogue> {
  const publication = await tx.tertiary_catalogue_publications.findFirst({
    where: scope,
    orderBy: { publication_version: 'desc' },
    select: { manifest: true, created_at: true },
  });
  if (!publication || !Array.isArray(publication.manifest))
    return { programmes: [], rules: [] };
  const manifest = publication.manifest;
  const created_at = { lte: publication.created_at };
  const programmes = await readCompleteSet(
    'published programme versions',
    (take, cursor) =>
      tx.tertiary_programme_versions.findMany({
        where: {
          ...scope,
          programme_key: { in: reviewedKeys(manifest, 'programme') },
          created_at,
        },
        select: {
          id: true,
          programme_key: true,
          version: true,
          academic_program_id: true,
          components: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  const rules = await readCompleteSet(
    'published prerequisite rules',
    (take, cursor) =>
      tx.tertiary_course_versions.findMany({
        where: {
          ...scope,
          course_key: { in: reviewedKeys(manifest, 'course') },
          created_at,
        },
        select: {
          id: true,
          course_key: true,
          version: true,
          prerequisites: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  return {
    programmes: latestBy(programmes, (row) => row.programme_key).map((row) => ({
      programmeId: row.academic_program_id,
      courses: row.components,
    })),
    rules: latestBy(rules, (row) => row.course_key),
  };
}

/** The published rules with a prerequisite, of the courses this programme lists. */
export async function programmeRules(
  tx: Tx,
  scope: QualificationScope,
  programmeId: string,
): Promise<PublishedRule[]> {
  const { programmes, rules } = await publishedCatalogue(tx, scope);
  const courses = new Set(
    programmes
      .filter((programme) => programme.programmeId === programmeId)
      .flatMap((programme) => programme.courses),
  );
  return rules
    .filter((r) => courses.has(r.course_key) && r.prerequisites.length > 0)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * J156: the one published rule a waiver answers, by programme and course. The
 * same prerequisite in two courses is two rules, so it must be named then.
 */
export async function publishedRule(
  tx: Tx,
  scope: QualificationScope,
  wanted: {
    programme_id: string;
    criterion: string;
    rule_id?: string;
    rule_version?: number;
  },
): Promise<PublishedRule> {
  const matching = (
    await programmeRules(tx, scope, wanted.programme_id)
  ).filter(
    (rule) =>
      rule.prerequisites.includes(wanted.criterion) &&
      (wanted.rule_id === undefined || rule.id === wanted.rule_id) &&
      (wanted.rule_version === undefined ||
        rule.version === wanted.rule_version),
  );
  if (matching.length !== 1) return refuse('QUALIFICATION_RULE_NOT_PUBLISHED');
  return matching[0];
}

/**
 * The programmes a waiver of this course must cover. A decision knows the
 * course and not the learner's programme, so (PROVISIONAL) every published
 * programme that lists the course needs its own waiver; null is never covered.
 */
export async function programmesListing(
  tx: Tx,
  scope: QualificationScope,
  courseKey: string,
): Promise<Array<string | null>> {
  const { programmes } = await publishedCatalogue(tx, scope);
  return programmes
    .filter((programme) => programme.courses.includes(courseKey))
    .map((programme) => programme.programmeId);
}

/** The rules a waiver can answer, as the screen lists them. */
export async function ruleChoices(
  tx: Tx,
  scope: QualificationScope,
  programmeId: string,
  cursor?: string,
) {
  await requireProgramme(tx, scope, programmeId);
  return (await programmeRules(tx, scope, programmeId))
    .filter(({ id }) => !cursor || id > cursor)
    .map((rule) => ({
      id: rule.id,
      label: `${rule.course_key} (v${rule.version})`,
      course_key: rule.course_key,
      prerequisites: rule.prerequisites,
    }));
}
