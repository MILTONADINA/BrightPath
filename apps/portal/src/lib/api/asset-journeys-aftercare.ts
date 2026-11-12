/**
 * Feature 58 asset journeys, part 2 (US-58.3/4/5): maintenance, disposal and
 * report wrappers over the NestJS journey routes.
 * - Every mutation sends `Idempotency-Key` equal to the body `intent_id`; a
 *   retry reuses both (the caller keeps the intent until success).
 * - Lists are keyset-paged (`cursor`) with `limit <= 100`.
 * - Money is an exact decimal string with its own ISO-4217 currency and is
 *   never summed across currencies here.
 */
import { backendApi } from './backendApi';

export const AFTERCARE_MAX_LIMIT = 100;
export const AFTERCARE_DEFAULT_LIMIT = 25;
/** Mirrors backend MONEY_PATTERN (numeric(18,4)). */
export const AFTERCARE_MONEY_PATTERN = /^(?:0|[1-9]\d{0,13})(?:\.\d{1,4})?$/;
/** Mirrors backend QUANTITY_PATTERN (numeric(18,6)). */
export const AFTERCARE_QUANTITY_PATTERN = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,6})?$/;
export const AFTERCARE_CURRENCY_PATTERN = /^[A-Z]{3}$/;
export const AFTERCARE_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class AftercareContractError extends Error {
  constructor(what: string) {
    super(`${what} contract is unavailable`);
    this.name = 'AftercareContractError';
  }
}

interface IntentBase { organizationId: string; intent_id: string }

async function postIntent<T>(path: string, body: IntentBase): Promise<T> {
  const { data } = await backendApi.post<T>(path, body, {
    headers: { 'Idempotency-Key': body.intent_id },
  });
  if (typeof data !== 'object' || data === null) throw new AftercareContractError(path);
  return data;
}

export interface AftercarePageQuery { organizationId: string; limit?: number; cursor?: string | null }
export interface KeysetMeta { limit: number; hasMore: boolean; nextCursor: string | null }

function pageParams(q: AftercarePageQuery): Record<string, string | number> {
  const raw = Math.trunc(q.limit ?? AFTERCARE_DEFAULT_LIMIT);
  const limit = Math.min(Math.max(1, raw), AFTERCARE_MAX_LIMIT);
  return { organizationId: q.organizationId, limit, ...(q.cursor ? { cursor: q.cursor } : {}) };
}

function assertMeta(meta: unknown, what: string): void {
  const m = meta as KeysetMeta | undefined;
  if (!m || typeof m.limit !== 'number' || typeof m.hasMore !== 'boolean') {
    throw new AftercareContractError(what);
  }
}

// ----------------------------------------------------- maintenance (58.3) ---

export type FaultRisk = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export interface FaultInput extends IntentBase { assetId: string; risk: FaultRisk; description: string }
export interface FaultResult {
  fault: { id: string; asset_id: string; risk: FaultRisk; description: string; reported_by: string };
  outOfServiceId: string;
}
export interface WorkOrderPart { name: string; quantity: string; unit: string }
export interface WorkOrderInput extends IntentBase {
  faultId: string;
  performerId: string;
  parts: WorkOrderPart[];
  costAmount: string;
  costCurrency: string;
  evidenceRef: string;
  resolution?: string;
}
export interface WorkOrderRecord {
  id: string;
  asset_id: string;
  fault_id: string;
  issued_by: string;
  performer_id: string;
  parts: WorkOrderPart[];
  cost_amount: string;
  cost_currency: string;
  evidence_ref: string;
  resolution: string | null;
  state: string;
}
export interface AcceptanceInput extends IntentBase {
  safetyInspectionRef: string;
  inspectionOutcome: 'PASSED' | 'FAILED';
  condition: string;
  baseCustodyVersion: number;
}
export interface AcceptanceRecord {
  id: string;
  work_order_id: string;
  asset_id: string;
  inspector_id: string;
  condition: string;
  condition_version: number;
  custody_version: number;
}
export interface OutOfServiceRow { id: string; asset_id: string; fault_id: string; state: string; created_at: string }
export interface OutOfServicePage { data: OutOfServiceRow[]; meta: KeysetMeta }

export async function fetchOutOfService(q: AftercarePageQuery): Promise<OutOfServicePage> {
  const { data } = await backendApi.get<OutOfServicePage>('/assets/reports/maintenance', {
    params: pageParams(q),
  });
  if (!Array.isArray(data?.data)) throw new AftercareContractError('Out-of-service cohort');
  assertMeta(data.meta, 'Out-of-service cohort');
  return data;
}

export async function reportFault(input: FaultInput): Promise<FaultResult> {
  const result = await postIntent<FaultResult>('/maintenance/faults', input);
  if (!result.fault?.id) throw new AftercareContractError('Fault');
  return result;
}

export const issueWorkOrder = (input: WorkOrderInput) =>
  postIntent<WorkOrderRecord>('/maintenance/work-orders', input);

export const recordAcceptance = (workOrderId: string, input: AcceptanceInput) =>
  postIntent<AcceptanceRecord>(
    `/maintenance/work-orders/${encodeURIComponent(workOrderId)}/acceptance`,
    input,
  );

// -------------------------------------------------------- disposal (58.4) ---

export type DisposalMethod = 'TRANSFER' | 'SALE' | 'DONATION' | 'DESTRUCTION';
export type DisposalState = 'REVIEWED' | 'APPROVED' | 'REFUSED' | 'DISPOSED' | 'REVERSED';
export const DISPOSAL_METHODS: readonly DisposalMethod[] = ['TRANSFER', 'SALE', 'DONATION', 'DESTRUCTION'];
export const IRREVERSIBLE_DISPOSAL_METHODS: readonly DisposalMethod[] = ['SALE', 'DESTRUCTION'];

export interface DisposalRequestInput extends IntentBase {
  assetId: string;
  method: DisposalMethod;
  reason: string;
  review: { valuation: boolean; data: boolean; safety: boolean };
  baseCustodyVersion: number;
}
export interface DisposalRecord {
  id: string;
  asset_id: string;
  method: DisposalMethod;
  state: DisposalState;
  requested_by: string;
  /** Server-reported; no route returns it today, so reversal stays hidden. */
  reversal_preconditions?: 'PASS' | 'FAIL' | null;
}
export interface DisposalApprovalInput extends IntentBase { decision: 'APPROVE' | 'REFUSE' }
export interface DisposalApprovalRecord {
  id: string;
  disposal_id: string;
  approver_id: string;
  decision: 'APPROVE' | 'REFUSE';
}
export interface DisposalEvidenceInput extends IntentBase {
  evidenceKind: DisposalMethod;
  evidenceRef: string;
  accountingRef: string;
  proceedsAmount?: string;
  proceedsCurrency?: string;
}
export interface DisposalEvidenceRecord {
  id: string;
  disposal_id: string;
  evidence_kind: DisposalMethod;
  evidence_ref: string;
  accounting_ref: string;
  proceeds_amount: string | null;
  proceeds_currency: string | null;
}
export interface DisposalReversalInput extends IntentBase {
  custodyRecoverable: boolean;
  custodyVerificationRef?: string;
  accountingRef: string;
  reason: string;
}
export interface DisposalCorrectionInput extends IntentBase {
  classification?: DisposalMethod;
  valueAmount?: string;
  valueCurrency?: string;
  accountingRef: string;
  reason: string;
}
export interface DisposalCorrectionRecord {
  id: string;
  disposal_id: string;
  kind: 'REVERSAL' | 'FORWARD';
  accounting_ref: string;
}

const disposalPath = (id: string, leaf: string) =>
  `/assets/disposals/${encodeURIComponent(id)}/${leaf}`;

export const requestDisposal = (input: DisposalRequestInput) =>
  postIntent<DisposalRecord>('/assets/disposals', input);
export const decideDisposal = (id: string, input: DisposalApprovalInput) =>
  postIntent<DisposalApprovalRecord>(disposalPath(id, 'approval'), input);
export const completeDisposal = (id: string, input: DisposalEvidenceInput) =>
  postIntent<DisposalEvidenceRecord>(disposalPath(id, 'evidence'), input);
export const reverseDisposal = (id: string, input: DisposalReversalInput) =>
  postIntent<DisposalCorrectionRecord>(disposalPath(id, 'reversal'), input);
export const correctDisposal = (id: string, input: DisposalCorrectionInput) =>
  postIntent<DisposalCorrectionRecord>(disposalPath(id, 'corrections'), input);

/** Reversal is offered only on a DISPOSED record the server reports as PASS. */
export function canOfferReversal(d: Pick<DisposalRecord, 'state' | 'reversal_preconditions'>): boolean {
  return d.state === 'DISPOSED' && d.reversal_preconditions === 'PASS';
}

// --------------------------------------------------------- reports (58.5) ---

export type RegisterState = 'ACTIVE' | 'DISPOSED' | 'MISSING' | 'OUT_OF_SERVICE';
export interface ReportQuery extends AftercarePageQuery {
  asOf?: string | null;
  currency?: string | null;
  categoryId?: string | null;
}
export interface RegisterRow {
  id: string;
  assetCode: string;
  assetName: string;
  categoryId: string;
  state: RegisterState;
  condition: string | null;
  custodyVersion: number;
  purchaseCost: { amount: string; currency: string } | null;
  missing: string[];
}
export interface RegisterReport {
  cohort: { organizationId: string; asOf: string; total: number };
  completeness: { rowsWithMissingFields: number; sourceVersion: string };
  data: RegisterRow[];
  meta: KeysetMeta;
}
export interface CurrencyPartition { currency: string; assetCount: number; recordedCost: string }
export interface ValuationReport {
  cohort: { organizationId: string; asOf: string };
  valuationStatus: string;
  basis: string;
  partitions: CurrencyPartition[];
  completeness: { currencyMissingCount: number };
}

function reportParams(q: ReportQuery, valuation: boolean): Record<string, string | number> {
  const params: Record<string, string | number> = {
    ...pageParams(q),
    ...(q.asOf ? { asOf: q.asOf } : {}),
    ...(q.categoryId ? { categoryId: q.categoryId } : {}),
  };
  if (valuation) {
    delete params.cursor;
    if (q.currency) params.currency = q.currency;
  }
  return params;
}

/** Not filtered by currency: a row without one would be silently dropped. */
export async function fetchRegister(q: ReportQuery): Promise<RegisterReport> {
  const { data } = await backendApi.get<RegisterReport>('/assets/reports/register', {
    params: reportParams(q, false),
  });
  if (
    !Array.isArray(data?.data) ||
    typeof data.cohort?.total !== 'number' ||
    typeof data.completeness?.rowsWithMissingFields !== 'number'
  ) {
    throw new AftercareContractError('Asset register');
  }
  assertMeta(data.meta, 'Asset register');
  return data;
}

export async function fetchValuation(q: ReportQuery): Promise<ValuationReport> {
  const { data } = await backendApi.get<ValuationReport>('/assets/reports/valuation', {
    params: reportParams(q, true),
  });
  if (
    !Array.isArray(data?.partitions) ||
    typeof data.valuationStatus !== 'string' ||
    typeof data.completeness?.currencyMissingCount !== 'number'
  ) {
    throw new AftercareContractError('Asset valuation');
  }
  return data;
}

/** A picked calendar date becomes its end-of-day UTC instant. */
export function asOfInstant(date: string | null | undefined): string | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return `${date}T23:59:59.999Z`;
}
