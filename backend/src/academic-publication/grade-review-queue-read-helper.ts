import type { Prisma } from '@prisma/client';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  versionScope,
  type GradeVersionRow,
} from './grade-version-store.helper';
import { REVIEW_QUEUE_STATES } from './grade-review-queue.helper';

/** Select latest non-drafts before filtering states: old submissions must not
 * reappear after publication/withdrawal. Scan bounded learner batches so sparse
 * queues still fill their page, with one extra eligible learner for keysets. */
export async function loadReviewQueueVersions(
  db: Prisma.TransactionClient,
  actor: AcademicActor,
  assessmentId: string,
  limit: number,
  cursor?: string,
): Promise<GradeVersionRow[]> {
  const queued: GradeVersionRow[] = [];
  const states: readonly string[] = REVIEW_QUEUE_STATES;
  let after = cursor;
  while (queued.length <= limit) {
    const batch = await db.grade_versions.findMany({
      where: {
        ...versionScope(actor),
        assessment_id: assessmentId,
        state: { not: 'DRAFT' },
        ...(after ? { learner_id: { gt: after } } : {}),
      },
      distinct: ['learner_id'],
      orderBy: [{ learner_id: 'asc' }, { version: 'desc' }],
      take: limit + 1,
    });
    for (const row of batch) {
      if (states.includes(row.state)) queued.push(row);
      if (queued.length > limit) return queued;
    }
    if (batch.length < limit + 1) break;
    after = batch[batch.length - 1].learner_id;
  }
  return queued;
}
