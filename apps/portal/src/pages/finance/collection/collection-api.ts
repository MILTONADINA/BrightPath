/**
 * Feature-19 collection calls through the portal's backendApi client only;
 * no direct database-provider call (CLAUDE.md rule 3). Paths are the spec API table
 * paths, relative to the /api/v1 prefix the client already carries.
 *
 * Every mutation sends the caller's `intent_id` in the body and the same value
 * as the `Idempotency-Key` header, so a retry after a lost response reuses the
 * one intent and the server returns its first outcome (FR-003, FR-006).
 *
 * FR-006: every call goes through collection-online-only. Offline, nothing is
 * sent, queued or cached; a lost mutation response is re-sent online only,
 * under the same intent, and an unknown outcome stays indeterminate.
 *
 * NOTE (FR-008): these wrappers stand in for the generated
 * @brightpath/shared projection until packages/shared is regenerated from
 * backend/openapi.json at batch time; see the stage wiring note.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionMutation, collectionRead } from './collection-online-only';
import type {
  AllocationInput,
  CollectionPage,
  FeeDraftInput,
  FeeDraftSummary,
  FeePolicyVersion,
  ObligationBatch,
  ProviderIntent,
  ReconcileResult,
  Settlement,
} from './collection-types';

export const COLLECTION_PAGE_LIMIT = 25;

export const COLLECTION_PATHS = {
  feeDrafts: '/finance/fee-policy-drafts',
  feeDraft: (id: string) => `/finance/fee-policy-drafts/${encodeURIComponent(id)}`,
  publishDraft: (id: string) =>
    `/finance/fee-policy-drafts/${encodeURIComponent(id)}/publish`,
  draftVersions: (id: string) =>
    `/finance/fee-policy-drafts/${encodeURIComponent(id)}/versions`,
  feeVersion: (id: string) =>
    `/finance/fee-policy-versions/${encodeURIComponent(id)}`,
  obligationBatches: '/finance/obligation-batches',
  obligationBatch: (id: string) =>
    `/finance/obligation-batches/${encodeURIComponent(id)}`,
  settlement: (id: string) => `/finance/settlements/${encodeURIComponent(id)}`,
  allocations: (id: string) =>
    `/finance/settlements/${encodeURIComponent(id)}/allocations`,
  intents: '/payments/intents',
  reconcile: (id: string) =>
    `/payments/intents/${encodeURIComponent(id)}/reconcile`,
} as const;

const idempotent = (intentId: string) => ({
  headers: { 'Idempotency-Key': intentId },
});

const pageParams = (cursor: string | null) => ({
  limit: COLLECTION_PAGE_LIMIT,
  ...(cursor ? { cursor } : {}),
});

export async function listFeeDrafts(
  cursor: string | null,
): Promise<CollectionPage<FeeDraftSummary>> {
  const { data } = await collectionRead(() =>
    backendApi.get<CollectionPage<FeeDraftSummary>>(
      COLLECTION_PATHS.feeDrafts,
      { params: pageParams(cursor) },
    ),
  );
  return data;
}

export async function createFeeDraft(
  intentId: string,
  input: FeeDraftInput,
): Promise<FeeDraftSummary> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<FeeDraftSummary>(
      COLLECTION_PATHS.feeDrafts,
      { ...input, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

/** Edits create a new draft version; `expected_version` is the compare-and-set. */
export async function updateFeeDraft(
  intentId: string,
  draftId: string,
  expectedVersion: number,
  input: FeeDraftInput,
): Promise<FeeDraftSummary> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.patch<FeeDraftSummary>(
      COLLECTION_PATHS.feeDraft(draftId),
      { ...input, expected_version: expectedVersion, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

export async function publishFeeDraft(
  intentId: string,
  draftId: string,
  expectedVersion: number,
): Promise<FeePolicyVersion> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<FeePolicyVersion>(
      COLLECTION_PATHS.publishDraft(draftId),
      { expected_version: expectedVersion, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

export async function listDraftVersions(
  draftId: string,
  cursor: string | null,
): Promise<CollectionPage<FeePolicyVersion>> {
  const { data } = await collectionRead(() =>
    backendApi.get<CollectionPage<FeePolicyVersion>>(
      COLLECTION_PATHS.draftVersions(draftId),
      { params: pageParams(cursor) },
    ),
  );
  return data;
}

export async function getFeeVersion(versionId: string): Promise<FeePolicyVersion> {
  const { data } = await collectionRead(() =>
    backendApi.get<FeePolicyVersion>(
      COLLECTION_PATHS.feeVersion(versionId),
    ),
  );
  return data;
}

/**
 * Starts or resumes one cohort issuance. Resuming re-sends the batch's own
 * `intent_id`, so the server continues the frozen cohort and version and
 * never issues an item twice.
 */
export async function issueObligationBatch(
  intentId: string,
  feeVersionId: string,
): Promise<ObligationBatch> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<ObligationBatch>(
      COLLECTION_PATHS.obligationBatches,
      { fee_version_id: feeVersionId, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

export async function getObligationBatch(
  batchId: string,
  cursor: string | null,
): Promise<ObligationBatch> {
  const { data } = await collectionRead(() =>
    backendApi.get<ObligationBatch>(
      COLLECTION_PATHS.obligationBatch(batchId),
      { params: pageParams(cursor) },
    ),
  );
  return data;
}

export async function getSettlement(settlementId: string): Promise<Settlement> {
  const { data } = await collectionRead(() =>
    backendApi.get<Settlement>(
      COLLECTION_PATHS.settlement(settlementId),
    ),
  );
  return data;
}

export async function allocateSettlement(
  intentId: string,
  settlementId: string,
  input: AllocationInput,
): Promise<Settlement> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<Settlement>(
      COLLECTION_PATHS.allocations(settlementId),
      { ...input, intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

/** Operator list of still-indeterminate provider intents. */
export async function listIndeterminateIntents(
  cursor: string | null,
): Promise<CollectionPage<ProviderIntent>> {
  const { data } = await collectionRead(() =>
    backendApi.get<CollectionPage<ProviderIntent>>(
      COLLECTION_PATHS.intents,
      { params: { ...pageParams(cursor), state: 'indeterminate' } },
    ),
  );
  return data;
}

/**
 * Asks the server to resolve one intent from authoritative provider status.
 * This never initiates a charge; the portal has no initiate or retry-charge
 * call at all (FR-013, US-19.8).
 */
export async function reconcileIntent(
  intentId: string,
  providerIntentId: string,
): Promise<ReconcileResult> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<ReconcileResult>(
      COLLECTION_PATHS.reconcile(providerIntentId),
      { intent_id: id },
      idempotent(id),
    ),
  );
  return data;
}

// Waiver, dispute and refund calls (FR-020, FR-024, FR-027) live beside this
// file to keep it under the portal file cap.
export * from './collection-adjustments-api';
