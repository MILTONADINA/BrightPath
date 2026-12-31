import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../../common/complete-read.helper';
import { UNIVERSITY_READ_BUDGET } from '../university-catalogue-reads.helper';
import {
  isCurrentlyAccepted,
  latestQualificationFacts,
} from './governed-qualification-reads.helper';
import type { QualificationScope } from './qualification-contract';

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
