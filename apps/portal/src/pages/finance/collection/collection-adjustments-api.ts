/**
 * Feature-19 waiver, dispute and refund calls (FR-020, FR-024, FR-027)
 * through the portal's backendApi client only, online-only (FR-006). Every
 * mutation sends its `intent_id` in the body and as the `Idempotency-Key`
 * header, so a retry after a lost response is the same request. Kept beside
 * collection-api.ts to respect the portal file cap.
 *
 * NOTE (FR-008): hand-written until packages/shared is regenerated from
 * backend/openapi.json at batch time.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionMutation, collectionRead } from './collection-online-only';
import type {
  AdjustmentPage,
  DisputeOpenInput,
  DisputeRecord,
  DisputeResolveInput,
  RefundPage,
  WaiverInput,
  WaiverRecord,
} from './collection-types';

export const ADJUSTMENT_PAGE_LIMIT = 25;

export const ADJUSTMENT_PATHS = {
  waivers: '/finance/waivers',
  disputes: '/finance/disputes',
  disputeResolution: (id: string) =>
    `/finance/disputes/${encodeURIComponent(id)}/resolution`,
  refunds: '/finance/refunds',
} as const;

const idempotent = (intentId: string) => ({
  headers: { 'Idempotency-Key': intentId },
});

/** Requests one exact waiver; success is reported only from this response. */
export async function requestWaiver(
  intentId: string,
  input: WaiverInput,
): Promise<WaiverRecord> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<WaiverRecord>(
      ADJUSTMENT_PATHS.waivers,
      { ...input, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

export async function listDisputes(
  cursor: string | null,
): Promise<AdjustmentPage<DisputeRecord>> {
  const { data } = await collectionRead(() =>
    backendApi.get<AdjustmentPage<DisputeRecord>>(ADJUSTMENT_PATHS.disputes, {
      params: { limit: ADJUSTMENT_PAGE_LIMIT, ...(cursor ? { cursor } : {}) },
    }),
  );
  return data;
}

export async function openDispute(
  intentId: string,
  input: DisputeOpenInput,
): Promise<DisputeRecord> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<DisputeRecord>(
      ADJUSTMENT_PATHS.disputes,
      { ...input, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

export async function resolveDispute(
  intentId: string,
  disputeId: string,
  input: DisputeResolveInput,
): Promise<DisputeRecord> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<DisputeRecord>(
      ADJUSTMENT_PATHS.disputeResolution(disputeId),
      { ...input, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

/** Read-only refund list; the panel never approves, processes or pays out. */
export async function listRefunds(cursor: string | null): Promise<RefundPage> {
  const { data } = await collectionRead(() =>
    backendApi.get<RefundPage>(ADJUSTMENT_PATHS.refunds, {
      params: { limit: ADJUSTMENT_PAGE_LIMIT, ...(cursor ? { after: cursor } : {}) },
    }),
  );
  return data;
}
