/**
 * Feature-19 obligation-batch calls (FR-019) through the portal's backendApi
 * client only, online-only. The batch row is counts-only
 * (FinanceObligationBatchResponseDto); its learners come from the separate
 * `.../items` page, whose cursor is the numeric sequence. Creation and
 * resumption are the declared operations; `intent_id` is in the body because
 * those DTOs declare it.
 *
 * Kept beside collection-api.ts (which re-exports them) to respect the portal
 * file cap. Hand-written until packages/shared is regenerated from
 * backend/openapi.json (FR-008).
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionMutation, collectionRead } from './collection-online-only';
import type { ObligationBatch, ObligationItemPage } from './collection-types';

export const COLLECTION_PAGE_LIMIT = 25;

export const COLLECTION_BATCH_PATHS = {
  obligationBatches: '/finance/obligation-batches',
  obligationBatch: (id: string) =>
    `/finance/obligation-batches/${encodeURIComponent(id)}`,
  obligationBatchItems: (id: string) =>
    `/finance/obligation-batches/${encodeURIComponent(id)}/items`,
  obligationBatchResume: (id: string) =>
    `/finance/obligation-batches/${encodeURIComponent(id)}/resume`,
} as const;

const idempotent = (intentId: string) => ({
  headers: { 'Idempotency-Key': intentId },
});

/**
 * POST obligation-batches: starts one cohort issuance from a published
 * version. Re-sending the same intent resumes the frozen cohort, so no item is
 * issued twice.
 */
export async function issueObligationBatch(
  intentId: string,
  feePolicyVersionId: string,
  termId?: string,
): Promise<ObligationBatch> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<ObligationBatch>(
      COLLECTION_BATCH_PATHS.obligationBatches,
      {
        intent_id: id,
        fee_policy_version_id: feePolicyVersionId,
        ...(termId ? { term_id: termId } : {}),
      },
      idempotent(id),
    ),
  );
  return data;
}

/** POST obligation-batches/:id/resume: decides the next chunk of unfinished items. */
export async function resumeObligationBatch(
  intentId: string,
  batchId: string,
): Promise<ObligationBatch> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<ObligationBatch>(
      COLLECTION_BATCH_PATHS.obligationBatchResume(batchId),
      { intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

/** GET obligation-batches/:id: counts and dates only. */
export async function getObligationBatch(batchId: string): Promise<ObligationBatch> {
  const { data } = await collectionRead(() =>
    backendApi.get<ObligationBatch>(COLLECTION_BATCH_PATHS.obligationBatch(batchId)),
  );
  return data;
}

/** GET obligation-batches/:id/items: the item cursor is the last sequence. */
export async function listObligationItems(
  batchId: string,
  cursor: number | null,
): Promise<ObligationItemPage> {
  const { data } = await collectionRead(() =>
    backendApi.get<ObligationItemPage>(COLLECTION_BATCH_PATHS.obligationBatchItems(batchId), {
      params: { limit: COLLECTION_PAGE_LIMIT, ...(cursor === null ? {} : { cursor }) },
    }),
  );
  return data;
}
