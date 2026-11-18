/**
 * Feature 58 asset journeys API (US-58.1 acquisition, US-58.2 assignment and
 * handover), through the NestJS backend only
 * (backend/src/assets/journeys/asj-acquisition.controller.ts, asj-custody.controller.ts).
 *
 * - Every mutation sends `Idempotency-Key`; where the DTO declares `intent_id`
 *   the same id travels in the body. A retry of the same payload reuses it.
 * - Lists use the keyset cursor with `limit <= 100`.
 * - Money and quantities stay exact decimal strings with currency or unit.
 *   Nothing here adds amounts, least of all across currencies.
 * - Errors are discriminated by `code`, never by HTTP status.
 */

import { backendApi } from './backendApi';

// ---- Types (wire shapes; Prisma Decimal serialises to string) -------------

export const ASJ_ACQUISITION_STAGES = [
  'REQUEST', 'APPROVAL', 'COMMITMENT', 'RECEIPT', 'IDENTITY', 'AVAILABLE_CUSTODY', 'ASSIGNMENT',
] as const;
export type AsjAcquisitionStage = (typeof ASJ_ACQUISITION_STAGES)[number];

export interface AsjCommitmentInput {
  organizationId: string;
  lineRef: string;
  orderRef: string;
  quantity: string;
  unit: string;
  amount: string;
  currency: string;
}

export interface AsjCommitment {
  id: string;
  requisition_id: string;
  line_ref: string;
  order_ref: string;
  quantity: string;
  unit: string;
  amount: string;
  currency: string;
}

export type AsjReceiptLineKind = 'ACCEPTED' | 'REFUSED' | 'ACCEPTED_EXCESS';

/** A fresh receipt answers planned lines (`kind`); a replay answers rows (`line_kind`). */
export interface AsjReceiptLine {
  kind?: AsjReceiptLineKind;
  line_kind?: AsjReceiptLineKind;
  quantity: string;
  unit?: string;
  reason: string | null;
}

export interface AsjReceipt {
  id: string;
  commitment_id: string;
  delivery_ref: string;
  order_ref: string;
  received_at: string;
}

export interface AsjReceiptResult {
  receipt: AsjReceipt | null;
  lines: AsjReceiptLine[];
  /** True when the server returned an earlier receipt (duplicate delivery or retry). */
  replayed: boolean;
}

export interface AsjReceiptInput {
  organizationId: string;
  commitmentId: string;
  deliveryRef: string;
  deliveredQuantity: string;
  refusedQuantity?: string;
  refusalReason?: string;
  unit: string;
  excessPolicy?: 'REFUSE' | 'ACCEPT_EXCESS';
  excessReason?: string;
  receivedAt: string;
}

export type AsjReservationState = 'RESERVED' | 'HANDED_OVER' | 'ACKNOWLEDGED' | 'RELEASED' | 'EXPIRED';
export type AsjHandoverState = 'AWAITING_ACK' | 'ACKNOWLEDGED' | 'EXPIRED' | 'CONFLICT';

export interface AsjReservation {
  id: string;
  asset_id: string;
  recipient_id: string;
  base_custody_version: number;
  state: AsjReservationState;
}

export interface AsjHandover {
  id: string;
  handover_id: string;
  reservation_id: string;
  recipient_id: string;
  state: AsjHandoverState;
  expires_at: string;
}

export type AsjTransitionKind = 'REVOKE' | 'LOST' | 'RETURN' | 'REASSIGN';
export type AsjTransitionOutcome = 'APPLIED' | 'PENDING' | 'CONFLICT';

export interface AsjTransitionInput {
  organizationId: string;
  kind: AsjTransitionKind;
  baseCustodyVersion: number;
  reason: string;
  toHolderId?: string;
}

export interface AsjTransition { id: string; kind: AsjTransitionKind; outcome?: AsjTransitionOutcome }

export interface AsjAdvisory {
  id: string;
  item_id: string;
  threshold: string;
  observed: string;
  unit: string;
  source_version: string;
  created_at?: string;
}

export interface AsjKeysetPage<T> {
  data: T[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

/** Assignable asset from the existing bounded `GET /assets` list. */
export interface AsjAssetOption {
  id: string;
  asset_name: string;
  serial_number?: string | null;
  /** Feature 58 custody version; absent on a server that has not migrated. */
  custody_version?: number | null;
}

// ---- Errors (by code, never by status) ------------------------------------

/** Registered disabled-operation codes (O-53-4: target and transitional). */
export const ASJ_DISABLED_CODES: ReadonlySet<string> = new Set([
  'RELEASE.OPERATION.DISABLED', 'RELEASE.AUTHORITY.UNAVAILABLE', 'RELEASE_AUTHORITY_UNAVAILABLE',
]);

type ErrorBody = { code?: unknown; error?: { code?: unknown } };

/** The global filter answers `{ success: false, error: { code } }`; a guard may answer `{ code }`. */
export function asjErrorCode(error: unknown): string | null {
  const body = (error as { response?: { data?: ErrorBody } })?.response?.data;
  const code = body?.error?.code ?? body?.code;
  return typeof code === 'string' ? code : null;
}

export function isAsjDisabled(error: unknown): boolean {
  const code = asjErrorCode(error);
  return code !== null && ASJ_DISABLED_CODES.has(code);
}

const ASJ_ERROR_COPY: Record<string, string> = {
  'ASSET.RECEIPT.CONFLICT':
    'This delivery reference was already received with different quantities. Check the delivery note; nothing was merged.',
  'ASSET.UNIT.MISMATCH': 'The delivered unit differs from the committed unit. Record it in the committed unit.',
  'ASSET.APPROVAL.MISSING': 'The requisition has no recorded approval. Approve it first.',
  'ASSET.SEPARATION_OF_DUTIES.VIOLATED': 'The requester cannot approve or commit their own requisition.',
  'ASSET.CUSTODY.STALE': 'This asset changed hands since you loaded it. Reload and try again.',
  'ASSET.INTENT.CONFLICT': 'This request was already sent with different details. Start a new request.',
  'ASSET.HANDOVER.CONFLICT': 'This handover is in conflict and needs reconciliation.',
  'ASSET.HANDOVER.EXPIRED': 'The handover expired before it was acknowledged.',
  'ASSET.TRANSITION.INVALID': 'The asset is not in a state that allows this change.',
};

export function asjErrorMessage(error: unknown): string {
  if (isAsjDisabled(error)) return 'This operation is not enabled for your school.';
  const code = asjErrorCode(error);
  return (code && ASJ_ERROR_COPY[code]) || 'Something went wrong. Check your connection and try again.';
}

// ---- Intent ids and values -------------------------------------------------

export const newIntentId = (): string => crypto.randomUUID();

/**
 * Same payload reuses the id held in `slot` (retry after a lost response); a
 * changed payload gets a new id (else the server answers ASSET.INTENT.CONFLICT).
 */
export function stableIntent(slot: { digest: string; id: string } | null, payload: unknown) {
  const digest = JSON.stringify(payload);
  if (slot && slot.digest === digest) return slot;
  return { digest, id: newIntentId() };
}

/** Mirror backend QUANTITY_PATTERN / MONEY_PATTERN (asj-common.dto.ts). */
export const ASJ_QUANTITY_PATTERN = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?$/;
export const ASJ_MONEY_PATTERN = /^(?:0|[1-9]\d{0,13})(?:\.\d{1,4})?$/;
export const ASJ_CURRENCY_PATTERN = /^[A-Z]{3}$/;

/** One amount with its currency; there is deliberately no sum helper. */
export const formatAsjMoney = (amount: string, currency: string) => `${currency} ${amount}`;
export const formatAsjQuantity = (quantity: string, unit?: string | null) =>
  unit ? `${quantity} ${unit}` : quantity;

export function clampAsjLimit(limit?: number): number {
  if (!limit || !Number.isFinite(limit)) return 25;
  return Math.min(100, Math.max(1, Math.trunc(limit)));
}

const idempotent = (key: string) => ({ headers: { 'Idempotency-Key': key } });

// ---- US-58.1 acquisition ---------------------------------------------------

export async function recordAsjCommitment(
  requisitionId: string,
  input: AsjCommitmentInput,
  intentId: string,
): Promise<AsjCommitment> {
  const { data } = await backendApi.post<AsjCommitment>(
    `/finance/procurement/requisitions/${encodeURIComponent(requisitionId)}/commitments`,
    { ...input, currency: input.currency.toUpperCase(), intent_id: intentId },
    idempotent(intentId),
  );
  return data;
}

export async function recordAsjReceipt(input: AsjReceiptInput, intentId: string): Promise<AsjReceiptResult> {
  const { data } = await backendApi.post<AsjReceiptResult>(
    '/assets/receipts', { ...input, intent_id: intentId }, idempotent(intentId),
  );
  if (!data || !Array.isArray(data.lines) || typeof data.replayed !== 'boolean') {
    throw new Error('Receipt response contract is unavailable');
  }
  return data;
}

export async function fetchAsjAdvisories(query: {
  organizationId: string;
  limit?: number;
  cursor?: string | null;
}): Promise<AsjKeysetPage<AsjAdvisory>> {
  const params = {
    organizationId: query.organizationId,
    limit: clampAsjLimit(query.limit),
    ...(query.cursor ? { cursor: query.cursor } : {}),
  };
  const { data } = await backendApi.get<AsjKeysetPage<AsjAdvisory>>('/assets/stores/advisories', { params });
  if (!Array.isArray(data?.data) || typeof data.meta?.hasMore !== 'boolean') {
    throw new Error('Advisory page contract is unavailable');
  }
  return data;
}

// ---- US-58.2 assignment and handover ---------------------------------------

/** Assets in one legacy status from the existing bounded `GET /assets` list (max 100). */
export async function fetchAsjAssets(status: 'available' | 'assigned', search?: string): Promise<AsjAssetOption[]> {
  const { data } = await backendApi.get<AsjAssetOption[]>('/assets', {
    params: { status, limit: 100, ...(search?.trim() ? { search: search.trim() } : {}) },
  });
  return Array.isArray(data) ? data : [];
}

export async function reserveAsjAsset(
  assetId: string,
  input: { organizationId: string; recipientId: string; baseCustodyVersion: number },
  intentId: string,
): Promise<AsjReservation> {
  const { data } = await backendApi.post<AsjReservation>(
    `/assets/${encodeURIComponent(assetId)}/reservations`, { ...input, intent_id: intentId }, idempotent(intentId),
  );
  return data;
}

/**
 * Keyed by the client-stable `handoverId`; a retry sends the same id and gets
 * the same handover. AssetJourneyHandoverDto declares no `intent_id` and the
 * global pipe forbids unknown properties, so the id is the key (Q-G2-1).
 */
export async function createAsjHandover(input: {
  organizationId: string;
  handoverId: string;
  reservationId: string;
}): Promise<AsjHandover> {
  const { data } = await backendApi.post<AsjHandover>('/assets/handovers', input, idempotent(input.handoverId));
  return data;
}

export async function transitionAsjAssignment(
  assetId: string,
  input: AsjTransitionInput,
  intentId: string,
): Promise<AsjTransition> {
  const { data } = await backendApi.post<AsjTransition>(
    `/assets/${encodeURIComponent(assetId)}/assignment-transitions`,
    { ...input, intent_id: intentId },
    idempotent(intentId),
  );
  return data;
}
