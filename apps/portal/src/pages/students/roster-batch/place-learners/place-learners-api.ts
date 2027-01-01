/**
 * Feature 96 FR-018: the calls that place one onboarding batch's learners. The
 * learners come from that batch's own items; the server answers every id.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { unwrapEnvelope, type CohortVersion, type VersionPage } from '@/lib/api/academic-versions';
import {
  learnerBatchCommitKey,
  listLearnerBatchItems,
  type LearnerBatchItem,
} from '@/lib/api/learner-batches';
import { assertRowCeiling } from '@/lib/api/bounded-rows';

const BASE = '/enrolment-batches';

export interface PlacementLearner {
  learner_id: string;
  learner_number: string;
}

export interface PlacementRequest {
  organization_id: string;
  cohort_version_id: string;
  effective_from: string;
  intent_id: string;
  items: (PlacementLearner & { item_id: string })[];
}

export interface PlacementSummary {
  batch_id: string;
  state: string;
  next_item_index: number;
  total_items: number;
  counts: { committed: number };
}

/** Every learner the onboarding batch created (at most 1,500, 100 a page). */
export async function loadCreatedLearners(onboardingBatchId: string): Promise<PlacementLearner[]> {
  const learners: PlacementLearner[] = [];
  for (let page = 0, more = true; more; page += 1) {
    const answer = await listLearnerBatchItems(onboardingBatchId, page, 100);
    for (const item of answer.data) {
      if (item.outcome === 'committed' && item.student_id) {
        learners.push({ learner_id: item.student_id, learner_number: item.learner_number });
      }
    }
    more = answer.meta.hasMore;
  }
  return learners;
}

/** Every published cohort of the school: the list is paged, so follow its cursor. */
export async function loadPublishedCohorts(): Promise<CohortVersion[]> {
  const cohorts: CohortVersion[] = [];
  let cursor: string | null | undefined;
  do {
    const { data } = await backendApi.get('/academic/cohorts', {
      params: { limit: 100, ...(cursor ? { cursor } : {}) },
    });
    const page = unwrapEnvelope<VersionPage<CohortVersion>>(data);
    assertRowCeiling('Cohorts', cohorts.length, page.data.length);
    cohorts.push(...page.data);
    cursor = page.meta?.nextCursor;
  } while (cursor);
  return cohorts.filter((cohort) => cohort.status === 'published');
}

export async function createPlacement(request: PlacementRequest): Promise<PlacementSummary> {
  const { data } = await backendApi.post<PlacementSummary>(BASE, request, {
    headers: { 'Idempotency-Key': request.intent_id },
  });
  return data;
}

export const isFinished = (batch: PlacementSummary) =>
  batch.state === 'committed' || batch.state === 'completed_with_failures';

/**
 * One chunk per call until the batch is finished; a stalled answer stops the
 * loop. `attempt` keeps a later press from being answered with the stalled one.
 */
export async function commitPlacement(
  batch: PlacementSummary,
  intentId: string,
  attempt: number,
): Promise<PlacementSummary> {
  let current = batch;
  for (;;) {
    const before = current.next_item_index;
    const { data } = await backendApi.post<PlacementSummary>(
      `${BASE}/${current.batch_id}/commit`,
      { intent_id: intentId },
      { headers: { 'Idempotency-Key': learnerBatchCommitKey(intentId, before, attempt) } },
    );
    current = data;
    if (isFinished(current) || current.next_item_index <= before) return current;
  }
}

/** The items that were not placed, with their reason codes. */
export async function loadUnplaced(batchId: string): Promise<LearnerBatchItem[]> {
  const refused: LearnerBatchItem[] = [];
  let after: number | null = null;
  do {
    const { data }: { data: { data: LearnerBatchItem[]; meta: { nextAfter: number | null } } } =
      await backendApi.get(`${BASE}/${batchId}/items`, {
        params: { limit: 100, ...(after === null ? {} : { after }) },
      });
    assertRowCeiling('Learners not placed', refused.length, data.data.length);
    refused.push(...data.data.filter((item) => item.outcome !== 'committed'));
    after = data.meta.nextAfter;
  } while (after !== null);
  return refused;
}
