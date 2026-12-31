import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../../common/complete-read.helper';
import { UNIVERSITY_READ_BUDGET } from '../university-catalogue-reads.helper';
import {
  isCurrentlyAccepted,
  latestQualificationFacts,
} from './governed-qualification-reads.helper';
import { refuse, type QualificationScope } from './qualification-contract';

/** Only the latest published version counts, including when it withdraws a record. */
export async function publishedSources(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  studentId: string,
) {
  const at = new Date();
  const rows = await readCompleteSet(
    'published achievement sources',
    (take, cursor) =>
      tx.learner_record_versions.findMany({
        where: {
          ...scope,
          student_id: studentId,
          family: 'student-achievement',
          publication: { is: { ...scope, published_at: { lte: at } } },
        },
        select: {
          id: true,
          record_id: true,
          record_version: true,
          action: true,
          achievement: {
            select: { tenant_id: true, organization_id: true, title: true },
          },
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      }),
    UNIVERSITY_READ_BUDGET,
  );
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    if ((latest.get(row.record_id)?.record_version ?? 0) < row.record_version)
      latest.set(row.record_id, row);
  }
  return [...latest.values()].flatMap((row) =>
    row.action === 'SET' &&
    row.achievement?.tenant_id === scope.tenant_id &&
    row.achievement.organization_id === scope.organization_id
      ? [
          {
            id: row.id,
            version: row.record_version,
            label: `${row.achievement.title} (v${row.record_version})`,
          },
        ]
      : [],
  );
}

export async function evidenceChoices(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  family: string,
  programme: string,
  student: string,
  cursor?: string,
) {
  const now = new Date();
  const choices =
    family === 'achievement'
      ? (await publishedSources(tx, scope, student)).map(({ id, label }) => ({
          id,
          label,
        }))
      : (
          await latestQualificationFacts(
            tx,
            scope,
            'achievement',
            { subject_id: student },
            programme,
          )
        )
          .filter((row) => isCurrentlyAccepted(row, now))
          .map((row) => ({
            id: row.id,
            label: `${row.criterion} (v${row.version})`,
          }));
  return choices
    .filter(({ id }) => !cursor || id > cursor)
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** A prerequisite code alone cannot distinguish two different published rules. */
export async function publishedRuleVersion(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  criterion: string,
) {
  const publication = await tx.tertiary_catalogue_publications.findFirst({
    where: scope,
    orderBy: { publication_version: 'desc' },
    select: { manifest: true, created_at: true },
  });
  if (!publication || !Array.isArray(publication.manifest))
    return refuse('QUALIFICATION_RULE_NOT_PUBLISHED');
  const keys = publication.manifest.flatMap((item) =>
    item &&
    typeof item === 'object' &&
    !Array.isArray(item) &&
    item.kind === 'course' &&
    item.reviewed === true &&
    typeof item.id === 'string'
      ? [item.id]
      : [],
  );
  const rules = await readCompleteSet(
    'published prerequisite rules',
    (take, cursor) =>
      tx.tertiary_course_versions.findMany({
        where: {
          ...scope,
          course_key: { in: keys },
          created_at: { lte: publication.created_at },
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
  const latest = new Map<string, (typeof rules)[number]>();
  for (const rule of rules) {
    if ((latest.get(rule.course_key)?.version ?? 0) < rule.version)
      latest.set(rule.course_key, rule);
  }
  const matching = [...latest.values()].filter((rule) =>
    rule.prerequisites.includes(criterion),
  );
  if (matching.length !== 1) return refuse('QUALIFICATION_RULE_NOT_PUBLISHED');
  return matching[0].version;
}
