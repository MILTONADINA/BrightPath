import type { Prisma } from '@prisma/client';
import type { AcademicActor } from './academic-publication-actor.helper';
import { loadReviewQueueVersions } from './grade-review-queue-read-helper';
import { loadScopedAssessment } from './grade-target.helper';
import { toGradeVersionView } from './grade-version-view.helper';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

/**
 * FR-020 (BP-GRADE-PUBLISH-001): the latest version of each learner while it
 * is APPROVED, for one assessment of the actor's school, keyset paged by
 * learner. It is the publisher's list of what can be published and is not
 * history: no reason, actor, review record, earlier version or other state.
 */
export async function readGradesAwaitingPublication(
  db: Prisma.TransactionClient,
  actor: AcademicActor,
  query: { assessment_id: string; cursor?: string; limit?: number },
) {
  await loadScopedAssessment(db, actor, query.assessment_id);
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const versions = await loadReviewQueueVersions(
    db,
    actor,
    query.assessment_id,
    limit,
    query.cursor,
    ['APPROVED'],
  );
  const page = versions.slice(0, limit);
  return {
    items: page.map((row) => {
      const view = toGradeVersionView(row);
      return {
        id: view.id,
        assessment_id: view.assessment_id,
        learner_id: view.learner_id,
        version: view.version,
        state: view.state,
        value: view.value,
        value_status: view.value_status,
        max_value: view.max_value,
      };
    }),
    pagination: 'LIVE_KEYSET' as const,
    next_cursor:
      versions.length > limit ? page[page.length - 1].learner_id : null,
  };
}
