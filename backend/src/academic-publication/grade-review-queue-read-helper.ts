import { Prisma } from '@prisma/client';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  versionScope,
  type GradeVersionRow,
} from './grade-version-store.helper';
import { REVIEW_QUEUE_STATES } from './grade-review-queue.helper';

/** Select latest non-drafts before filtering states: old submissions must not
 * reappear after publication/withdrawal. Deduplicate and bound the eligible
 * page in PostgreSQL, not Prisma's in-memory distinct implementation. */
export async function loadReviewQueueVersions(
  db: Prisma.TransactionClient,
  actor: AcademicActor,
  assessmentId: string,
  limit: number,
  cursor?: string,
  states: readonly string[] = REVIEW_QUEUE_STATES,
): Promise<GradeVersionRow[]> {
  const scope = versionScope(actor);
  const selected = await db.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT id FROM (
      SELECT DISTINCT ON (learner_id) id, learner_id, state
      FROM public.grade_versions
      WHERE tenant_id = ${scope.tenant_id}::uuid
        AND organization_id = ${scope.organization_id}::uuid
        AND assessment_id = ${assessmentId}::uuid
        AND state <> 'DRAFT'
        ${cursor ? Prisma.sql`AND learner_id > ${cursor}::uuid` : Prisma.empty}
      ORDER BY learner_id, version DESC
    ) AS latest
    WHERE state IN (${Prisma.join([...states])})
    ORDER BY learner_id
    LIMIT ${limit + 1}
  `);
  if (selected.length === 0) return [];
  // Hydrate through Prisma to preserve Decimal and timestamptz field types.
  return db.grade_versions.findMany({
    where: {
      ...scope,
      assessment_id: assessmentId,
      id: { in: selected.map((row) => row.id) },
    },
    orderBy: { learner_id: 'asc' },
    take: limit + 1,
  });
}
