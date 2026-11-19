/**
 * Wire shapes the feature-19 collection screens read from the NestJS API
 * (features/feature-19-finance-collection.md, API Requirements). Money is an
 * exact decimal string plus one ISO 4217 code; it is never a JavaScript
 * number and never summed across currencies in the portal.
 *
 * Hand-written until packages/shared is regenerated from backend/openapi.json
 * at batch time (FR-008: the vocabulary is defined in backend DTOs and
 * consumed unchanged by the generated projections). Replace these with the
 * generated types then; do not extend them by guessing.
 */

export interface CollectionMoney {
  /** Exact decimal string, e.g. "2000.00". */
  amount: string;
  /** ISO 4217 code from the server record; never a client default. */
  currency: string;
}

export interface CollectionPage<T> {
  items: T[];
  next_cursor: string | null;
  /** Declared completeness of the page set (BP-PAGE-COMPLETENESS-001). */
  complete: boolean;
}

export interface FeeDraftScope {
  school_name: string | null;
  period: string | null;
  cohort: string | null;
  currency: string | null;
  due_rule: string | null;
}

export interface FeeDraftSummary {
  id: string;
  name: string;
  version: number;
  scope: FeeDraftScope;
  amount: CollectionMoney | null;
  /** Server-reported ambiguities that block publication. */
  ambiguities: string[];
  updated_at: string;
}

export interface FeeDraftInput {
  name: string;
  period: string;
  cohort: string;
  currency: string;
  amount: string;
  due_rule: string;
}

export interface FeePolicyVersion {
  id: string;
  draft_id: string;
  version: number;
  period: string | null;
  cohort: string | null;
  currency: string | null;
  published_at: string;
  content_digest: string;
}

export type ObligationItemOutcome = 'issued' | 'refused' | 'unfinished';

export type ObligationRefusalReason =
  | 'missing_currency'
  | 'duplicate_payer_linkage'
  | 'stale_enrolment'
  | 'unpublished_version'
  | string;

export interface ObligationBatchItem {
  item_intent_id: string;
  learner_display_name: string;
  outcome: ObligationItemOutcome;
  refusal_reason: ObligationRefusalReason | null;
  amount: CollectionMoney | null;
}

export type ObligationBatchStatus = 'running' | 'partial' | 'complete';

export interface ObligationBatch {
  id: string;
  intent_id: string;
  fee_version_id: string;
  fee_version_number: number; // justified: fee policy revision number, not a fee
  status: ObligationBatchStatus;
  resumed: boolean;
  cohort_size: number;
  issued_count: number;
  refused_count: number;
  unfinished_count: number;
  items: CollectionPage<ObligationBatchItem>;
}

/** A settlement is allocatable only when the server reports `settled`. */
export type SettlementState = 'settled' | 'accepted' | 'indeterminate';

export interface SettlementObligation {
  id: string;
  learner_display_name: string;
  description: string;
  outstanding: CollectionMoney;
}

export interface Settlement {
  id: string;
  state: SettlementState;
  payer_text: string | null;
  receipt_reference: string | null;
  settled: CollectionMoney;
  allocated: CollectionMoney;
  /** Server-computed; the portal never derives it by subtraction. */
  unallocated: CollectionMoney;
  eligible_obligations: SettlementObligation[];
}

export interface AllocationInput {
  obligation_id: string;
  amount: string;
  currency: string;
}

/** Provider intent states the API declares; only the server sets them. */
export type ProviderIntentState =
  | 'reserved'
  | 'indeterminate'
  | 'settled'
  | 'failed';

export interface ProviderIntent {
  id: string;
  effect_id: string | null;
  state: ProviderIntentState;
  reserved: CollectionMoney;
  /** Present only when a ledger settlement fact exists for this intent. */
  ledger_settlement_id: string | null;
  created_at: string;
  last_checked_at: string | null;
}

export interface ReconcileResult {
  intent: ProviderIntent;
  conclusive: boolean;
}

/**
 * An overdue consequence the backend returns only under an approved due
 * policy (BP-FINANCE-DUE-POLICY-001). Absent means no overdue label.
 */
export interface DuePolicyConsequence {
  due_policy_version_id: string;
  approved: true;
  kind: 'overdue_label';
}

/** Server page of the feature-19 adjustment lists (waivers, disputes). */
export interface AdjustmentPage<T> {
  data: T[];
  next_cursor: string | null;
  complete: boolean;
}

/** POST /finance/waivers body (FinanceWaiverRequestDto). */
export interface WaiverInput {
  invoice_id: string;
  amount: string;
  currency: string;
  reason: string;
  policy_reference: string;
}

export interface WaiverRecord {
  id: string;
  invoice_id: string;
  amount: string;
  currency: string;
  status: 'requested' | 'applied' | 'rejected';
  version: number;
  kind: 'waiver';
}

export type DisputeStatus = 'open' | 'upheld' | 'rejected' | 'withdrawn';
export type DisputeOutcome = Exclude<DisputeStatus, 'open'>;

/** FinanceDisputeResponseDto. A dispute never edits the settlement. */
export interface DisputeRecord {
  id: string;
  payment_id: string;
  amount: string;
  currency: string;
  status: DisputeStatus;
  version: number;
  response_deadline: string | null;
}

export interface DisputeOpenInput {
  payment_id: string;
  amount: string;
  currency: string;
  reason: string;
}

export interface DisputeResolveInput {
  outcome: DisputeOutcome;
  reason: string;
  expected_version: number;
}

/** Server refund status (REFUND_RESPONSE_STATUSES). */
export type RefundServerStatus = 'pending' | 'approved' | 'processed' | 'rejected';

/** RefundPageItemDto fields the refund panel reads. */
export interface RefundRecord {
  id: string;
  payment_id: string;
  amount: string;
  currency: string;
  status: RefundServerStatus | string;
  created_at: string;
}

/** RefundPageResponseDto. */
export interface RefundPage {
  data: RefundRecord[];
  meta: { hasMore: boolean; nextCursor: string | null };
}
