/**
 * Feature-19 collection calls through the portal's backendApi client only;
 * no direct database-provider call (CLAUDE.md rule 3). Paths are the API table
 * paths, relative to the /api/v1 prefix the client already carries.
 *
 * Request and response shapes are the backend DTOs, not a guess:
 * - fee policies are `FeePolicyVersionResponseDto` rows in a
 *   `FeePolicyPageResponseDto` page (`data` / `meta.nextCursor`, filter
 *   `after`), created and edited with the declared draft fields and the
 *   `expected_revision` compare-and-set;
 * - an obligation batch is counts-only (`FinanceObligationBatchResponseDto`);
 *   its learners come from the separate `.../items` page;
 * - a settlement is `FinanceAdjustmentsSettlementResponseDto` and allocation
 *   returns `FinanceLedgerAllocateResponseDto` (explicit `lines`).
 *
 * The global validation pipe runs with whitelist + forbidNonWhitelisted, so a
 * mutation body carries `intent_id` only where the DTO declares it (obligation
 * batch, allocation, reconcile). Every other mutation binds its intent to the
 * `Idempotency-Key` header alone, so a retry after a lost response reuses the
 * one intent and the server returns its first outcome (FR-003, FR-006).
 *
 * FR-006: every call goes through collection-online-only. Offline, nothing is
 * sent, queued or cached.
 *
 * NOTE (FR-008): these wrappers stand in for the generated
 * @brightpath/shared projection until packages/shared is regenerated from
 * backend/openapi.json at batch time.
 */
import { backendApi } from '@/lib/api/backend-api-client';
import { collectionMutation, collectionRead } from './collection-online-only';
import type {
  AllocationInput,
  AllocationPage,
  AllocationResult,
  CollectionPage,
  FeePolicyCreateInput,
  FeePolicyListQuery,
  FeePolicyPage,
  FeePolicyPublishInput,
  FeePolicyStatus,
  FeePolicyUpdateInput,
  FeePolicyVersion,
  ProviderIntent,
  ReconcileResult,
  Settlement,
} from './collection-types';

export const COLLECTION_PAGE_LIMIT = 25;

export const COLLECTION_PATHS = {
  feePolicies: '/finance/fee-policy-drafts',
  feePolicy: (id: string) => `/finance/fee-policy-drafts/${encodeURIComponent(id)}`,
  publishFeePolicy: (id: string) =>
    `/finance/fee-policy-drafts/${encodeURIComponent(id)}/publish`,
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

const afterCursor = (cursor: string | null) => (cursor ? { after: cursor } : {});

/** GET fee-policy-drafts: keyset page; `after` is the opaque meta.nextCursor. */
export async function listFeePolicies(
  cursor: string | null,
  filter: { academic_year_id?: string; status?: FeePolicyStatus } = {},
): Promise<FeePolicyPage> {
  const params: FeePolicyListQuery = {
    limit: COLLECTION_PAGE_LIMIT,
    ...filter,
    ...afterCursor(cursor),
  };
  const { data } = await collectionRead(() =>
    backendApi.get<FeePolicyPage>(COLLECTION_PATHS.feePolicies, { params }),
  );
  return data;
}

/** POST fee-policy-drafts (CreateFeePolicyDto); the intent is header-only. */
export async function createFeeDraft(
  intentId: string,
  input: FeePolicyCreateInput,
): Promise<FeePolicyVersion> {
  const { data } = await collectionMutation(intentId, () =>
    backendApi.post<FeePolicyVersion>(
      COLLECTION_PATHS.feePolicies,
      input,
      idempotent(intentId),
    ),
  );
  return data;
}

/**
 * PATCH fee-policy-drafts/:id (UpdateFeePolicyDto). Scope fields are not
 * accepted on an edit: the year, school and tenant are fixed at creation.
 */
export async function updateFeeDraft(
  intentId: string,
  draftId: string,
  expectedRevision: number,
  input: FeePolicyUpdateInput,
): Promise<FeePolicyVersion> {
  const { data } = await collectionMutation(intentId, () =>
    backendApi.patch<FeePolicyVersion>(
      COLLECTION_PATHS.feePolicy(draftId),
      { ...input, expected_revision: expectedRevision },
      idempotent(intentId),
    ),
  );
  return data;
}

/** POST fee-policy-drafts/:id/publish (PublishFeePolicyDto). */
export async function publishFeeDraft(
  intentId: string,
  draftId: string,
  expectedRevision: number,
): Promise<FeePolicyVersion> {
  const body: FeePolicyPublishInput = { expected_revision: expectedRevision };
  const { data } = await collectionMutation(intentId, () =>
    backendApi.post<FeePolicyVersion>(
      COLLECTION_PATHS.publishFeePolicy(draftId),
      body,
      idempotent(intentId),
    ),
  );
  return data;
}

/** GET fee-policy-drafts/:id: a draft revision or a published version. */
export async function getFeePolicy(versionId: string): Promise<FeePolicyVersion> {
  const { data } = await collectionRead(() =>
    backendApi.get<FeePolicyVersion>(COLLECTION_PATHS.feePolicy(versionId)),
  );
  return data;
}

/**
 * NOT_PROVEN: the declared list has no policy filter, so published versions
 * are read per academic year (`status=published`). A per-policy history needs
 * a backend filter that does not exist yet.
 */
export async function listPublishedVersions(
  academicYearId: string,
  cursor: string | null,
): Promise<FeePolicyPage> {
  return listFeePolicies(cursor, { academic_year_id: academicYearId, status: 'published' });
}

/** GET finance/settlements/:id: the recorded settlement fact. */
export async function getSettlement(settlementId: string): Promise<Settlement> {
  const { data } = await collectionRead(() =>
    backendApi.get<Settlement>(COLLECTION_PATHS.settlement(settlementId)),
  );
  return data;
}

/**
 * GET finance/settlements/:id/allocations: the allocation facts with the
 * ledger's own settled/allocated/unallocated summary.
 */
export async function listSettlementAllocations(
  settlementId: string,
  cursor: string | null,
): Promise<AllocationPage> {
  const { data } = await collectionRead(() =>
    backendApi.get<AllocationPage>(COLLECTION_PATHS.allocations(settlementId), {
      params: { limit: COLLECTION_PAGE_LIMIT, ...(cursor ? { cursor } : {}) },
    }),
  );
  return data;
}

/**
 * POST finance/settlements/:id/allocations (FinanceLedgerAllocateDto): the
 * actor's explicit lines; the response carries the ledger summary.
 */
export async function allocateSettlement(
  intentId: string,
  settlementId: string,
  input: AllocationInput,
): Promise<AllocationResult> {
  const { data } = await collectionMutation(intentId, (id) =>
    backendApi.post<AllocationResult>(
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
      { params: { limit: COLLECTION_PAGE_LIMIT, ...(cursor ? { cursor } : {}), state: 'indeterminate' } },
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

// Obligation-batch calls (FR-019) and the waiver, dispute and refund calls
// (FR-020, FR-024, FR-027) live beside this file to keep it under the portal
// file cap.
export * from './collection-batch-api';
export * from './collection-adjustments-api';
export * from './collection-invoices-api';
