/**
 * FR-014 (BP-FEE-ITEM-001) fee item calls through backendApi only, on the
 * paths backend/openapi.json declares:
 *   GET  /finance/fee-items                 (cursor, limit <= 100)
 *   POST /finance/fee-items                 (FinanceFeeItemCreateDto)
 *   POST /finance/fee-items/:id/supersede   (FinanceFeeItemSupersedeDto)
 * Both DTOs declare `intent_id` (the domain ZERO_OR_ONE key), so the intent
 * goes in the body AND the Idempotency-Key header; a retry after a lost
 * response reuses it. Online-only (FR-006): nothing is queued or cached.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { COLLECTION_PAGE_LIMIT } from './collection-api';
import { collectionMutation, collectionRead } from './collection-online-only';
import type { FeeItem, FeeItemCreateFields, FeeItemPage, FeeItemSupersedeFields } from './fee-item-types';

export const FEE_ITEM_PATHS = {
  items: '/finance/fee-items',
  supersede: (id: string) => `/finance/fee-items/${encodeURIComponent(id)}/supersede`,
} as const;

const idempotent = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

/** GET fee-items: one keyset page; `cursor` is the previous page's `next_cursor`. */
export async function listFeeItems(cursor: string | null): Promise<FeeItemPage> {
  const params = { limit: COLLECTION_PAGE_LIMIT, ...(cursor ? { cursor } : {}) };
  const { data } = await collectionRead(() =>
    backendApi.get<FeeItemPage>(FEE_ITEM_PATHS.items, { params }),
  );
  return data;
}

/** POST fee-items: creates version 1 of a new lineage. */
export async function createFeeItem(intentId: string, input: FeeItemCreateFields): Promise<FeeItem> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<FeeItem>(FEE_ITEM_PATHS.items, { ...input, intent_id: id }, idempotent(id)),
  );
  return data;
}

/** POST fee-items/:id/supersede: retires `itemId` and appends the next version. */
export async function supersedeFeeItem(
  intentId: string,
  itemId: string,
  input: FeeItemSupersedeFields,
): Promise<FeeItem> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<FeeItem>(
      FEE_ITEM_PATHS.supersede(itemId),
      { ...input, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}
