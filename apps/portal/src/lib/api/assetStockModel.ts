/**
 * Feature 59 (asset and stock model) API client.
 *
 * Every call goes through the NestJS backend (`backendApi`), never Supabase.
 * Decimals (money, quantities) are exact strings end to end. Clients branch on
 * the error `code`, never on the HTTP status. Effectful calls send a stable
 * `intent_id` in the body and the same value as the `Idempotency-Key` header,
 * so a retry of the same click never creates a second record.
 */
import { backendApi } from './backendApi';

export type Page<T> = { items: T[]; next_cursor: string | null };
export type PageQuery = { cursor?: string; limit?: number };

export interface RegisterRow {
  id: string;
  asset_code: string;
  asset_name: string;
  organization_id: string;
  legal_owner_organization_id: string | null;
  class_code: string | null;
  state: string;
  purchase: { amount: string | null; currency: string | null };
  valuation_status: 'POLICY_MISSING' | 'CLASS_NOT_ENABLED';
  custody_version: number;
}
export interface RegisterPage extends Page<RegisterRow> {
  completeness: { returned: number; total: number };
}
export interface RegisterQuery extends PageQuery {
  classCode?: string;
  organizationId?: string;
}

export type Valuation =
  | { status: 'POLICY_MISSING'; reason: string; asset_id: string; as_of: string }
  | {
      amount: string;
      currency: string;
      policyVersion: string;
      sources: { kind: string; ref: string }[];
    };

export interface CustodyEvent {
  id: string;
  version_no: number;
  event_type: 'RELEASED' | 'RECEIVED';
  handover_id: string;
  organization_id: string;
  created_by: string;
  created_at: string;
}
export interface CustodyHistory extends Page<CustodyEvent> {
  asset_id: string;
  legal_owner_organization_id: string | null;
}

export type HandoverOutcome = 'REJECTED' | 'CANCELLED' | 'INDETERMINATE';
export interface OutcomeRecord {
  id: string;
  handover_id: string;
  outcome: HandoverOutcome;
  reason: string;
  created_by: string;
  created_at: string;
  replayed: boolean;
}
export interface Handover {
  id: string;
  asset_id: string;
  base_custody_version: number;
  source_organization_id: string;
  destination_organization_id: string;
  status: 'RECEIVED' | HandoverOutcome;
  legs: CustodyEvent[];
  outcome: OutcomeRecord | null;
  created_at: string;
}

export interface StockBalance {
  item_id: string;
  unit: string;
  on_hand: string;
  in_transit: string;
  quarantined: string;
  committed: string;
  available: string;
}
export interface StockMovement {
  id: string;
  movement_type: string;
  bucket: string;
  quantity: string;
  unit: string;
  lot: string | null;
  serial: string | null;
  expiry: string | null;
  source_ref: string | null;
  destination_ref: string | null;
  approved_by: string | null;
  reason: string;
  occurred_at: string;
}
export interface StockReservation {
  id: string;
  quantity: string;
  unit: string;
  state: 'HELD' | 'RELEASED' | 'CONSUMED';
  state_version: number;
  reason: string;
  created_at: string;
  resolved_at: string | null;
}
export interface StockCount {
  id: string;
  counted_quantity: string;
  expected_on_hand: string;
  unit: string;
  counted_by: string;
  counted_at: string;
}
export interface StockVariance {
  id: string;
  count_id: string;
  variance_quantity: string;
  unit: string;
  corrected: boolean;
  created_at: string;
}
export type ItemPage<T> = Page<T> & { item_id: string; unit: string };

export interface CustodyHandoverInput {
  intent_id: string;
  assetId: string;
  baseCustodyVersion: number;
  sourceOrganizationId: string;
  destinationOrganizationId: string;
  receiverRef?: string;
  reservationId?: string;
}
export interface OwnershipTransferInput {
  intent_id: string;
  assetId: string;
  toOrganizationId: string;
  reason?: string;
}
export interface StockCountInput {
  intent_id: string;
  itemId: string;
  countedQuantity: string;
  unit: string;
}

/** A fresh intent id for one user action; reuse it for that action's retries. */
export function newIntentId(): string {
  return crypto.randomUUID();
}

/** The backend's typed error code, from either envelope shape, or null. */
export function errorCode(error: unknown): string | null {
  const data = (error as { response?: { data?: unknown } })?.response?.data;
  if (!data || typeof data !== 'object') return null;
  const nested = (data as { error?: { code?: unknown } }).error?.code;
  if (typeof nested === 'string') return nested;
  const flat = (data as { code?: unknown }).code;
  return typeof flat === 'string' ? flat : null;
}

const idem = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

export async function fetchAssetRegister(query: RegisterQuery = {}) {
  const { data } = await backendApi.get<RegisterPage>('/assets/register', { params: query });
  return data;
}

export async function fetchAssetValuation(assetId: string, asOf: string) {
  const { data } = await backendApi.get<Valuation>(`/assets/${assetId}/valuation`, {
    params: { asOf },
  });
  return data;
}

export async function fetchCustodyHistory(assetId: string, query: PageQuery = {}) {
  const { data } = await backendApi.get<CustodyHistory>(`/assets/${assetId}/custody-history`, {
    params: query,
  });
  return data;
}

export async function fetchHandover(handoverId: string) {
  const { data } = await backendApi.get<Handover>(`/assets/custody-handovers/${handoverId}`);
  return data;
}

export async function recordHandoverOutcome(
  handoverId: string,
  input: { intent_id: string; outcome: HandoverOutcome; reason: string },
) {
  const { data } = await backendApi.post<OutcomeRecord>(
    `/assets/custody-handovers/${handoverId}/outcomes`,
    input,
    idem(input.intent_id),
  );
  return data;
}

export async function createCustodyHandover(input: CustodyHandoverInput) {
  const { data } = await backendApi.post('/assets/custody-handovers', input, idem(input.intent_id));
  return data;
}

export async function requestOwnershipTransfer(input: OwnershipTransferInput) {
  const { data } = await backendApi.post('/assets/ownership-transfers', input, idem(input.intent_id));
  return data;
}

export async function approveOwnershipTransfer(requestId: string, intentId: string) {
  const { data } = await backendApi.post(
    `/assets/ownership-transfers/${requestId}/approval`,
    { intent_id: intentId },
    idem(intentId),
  );
  return data;
}

export async function fetchStockBalance(itemId: string) {
  const { data } = await backendApi.get<StockBalance>(`/assets/stores/items/${itemId}/balance`);
  return data;
}

type StockKind = 'movements' | 'reservations' | 'counts' | 'variances';
async function fetchItemRecords<T>(itemId: string, kind: StockKind, query: PageQuery) {
  const { data } = await backendApi.get<ItemPage<T>>(`/assets/stores/items/${itemId}/${kind}`, {
    params: query,
  });
  return data;
}

export const fetchStockMovements = (itemId: string, query: PageQuery = {}) =>
  fetchItemRecords<StockMovement>(itemId, 'movements', query);
export const fetchStockReservations = (itemId: string, query: PageQuery = {}) =>
  fetchItemRecords<StockReservation>(itemId, 'reservations', query);
export const fetchStockCounts = (itemId: string, query: PageQuery = {}) =>
  fetchItemRecords<StockCount>(itemId, 'counts', query);
export const fetchStockVariances = (itemId: string, query: PageQuery = {}) =>
  fetchItemRecords<StockVariance>(itemId, 'variances', query);

/** Records a physical count. It opens a variance; it never edits the balance. */
export async function recordStockCount(input: StockCountInput) {
  const { data } = await backendApi.post('/assets/stores/counts', input, idem(input.intent_id));
  return data;
}

/** FR-006: one completion in a work order's chain; money is amount + currency. */
export interface MaintenanceCompletion {
  id: string;
  work_order_version: number;
  performer_ref: string;
  performed_at: string;
  performed_local_date: string | null;
  performed_local_time: string | null;
  performed_timezone: string | null;
  findings: string | null;
  cost: { amount: string | null; currency: string | null };
  finance_ref: string;
  inspection_ref: string;
  next_due_rule: string;
  accepted_by: string;
  supersedes_completion_id: string | null;
  superseded_by_completion_id: string | null;
}
export interface MaintenanceWorkOrder {
  id: string;
  title: string;
  status: string;
  priority: string;
  work_order_version: number;
  created_at: string;
  completions: MaintenanceCompletion[];
}
export interface AssetMaintenancePage extends Page<MaintenanceWorkOrder> {
  asset_id: string;
  chains_complete: boolean;
}

export async function fetchAssetMaintenance(assetId: string, query: PageQuery = {}) {
  const { data } = await backendApi.get<AssetMaintenancePage>(`/assets/${assetId}/maintenance`, {
    params: query,
  });
  return data;
}
