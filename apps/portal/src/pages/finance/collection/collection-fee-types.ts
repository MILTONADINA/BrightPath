/**
 * Fee-policy, obligation-batch and settlement/allocation wire shapes, exactly
 * as the backend DTOs declare them: FeePolicyVersionResponseDto and its page,
 * the Create/Update/Publish fee-policy DTOs, FinanceObligationBatch/Item, and
 * FinanceAdjustmentsSettlement plus the FinanceLedger allocation DTOs.
 *
 * Kept beside collection-types.ts (which re-exports them) to respect the
 * portal file cap. Money stays an exact decimal string; the portal never sums
 * or converts it. Hand-written until packages/shared is regenerated from
 * backend/openapi.json (FR-008); do not extend by guessing.
 */

/** FEE_POLICY_STATUSES: only the server sets a policy row's status. */
export type FeePolicyStatus = 'draft' | 'published';

/** FEE_POLICY_DUE_RULES: the only due rules the backend accepts. */
export type FeePolicyDueRule = 'day_of_month' | 'days_after_issue';

/** Per-rule bound of `due_offset` (backend DUE_OFFSET_MAX). */
export const DUE_OFFSET_MAX: Readonly<Record<FeePolicyDueRule, number>> = Object.freeze({
  day_of_month: 31,
  days_after_issue: 366,
});

/**
 * FeePolicyVersionResponseDto: one fee-policy row, as create, update and publish
 * return it; both reads add the names in FeePolicyVersionRead. A draft
 * row is revised in place (`revision`); a published row is frozen and carries
 * `version_no` and `published_at`.
 */
export interface FeePolicyVersion {
  id: string;
  tenant_id: string;
  policy_id: string;
  status: FeePolicyStatus;
  revision: number;
  version_no: number | null;
  organization_id: string | null;
  academic_year_id: string;
  name: string;
  cohort_grade_level_id: string | null;
  cohort_all_grades: boolean;
  currency: string | null;
  due_rule: FeePolicyDueRule | null;
  due_offset: number | null;
  discount_precedence: string[];
  fee_structure_ids: string[];
  fee_item_ids?: string[];
  lines: Record<string, unknown>[];
  /** Draft reads only: fees that cannot be resolved or billed. */
  preview_incomplete?: boolean;
  missing_fees?: string[];
  created_by: string;
  updated_by: string;
  published_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * FeePolicyVersionReadResponseDto: what both reads return. A name is null when
 * there is none, or none the caller may see.
 */
export interface FeePolicyVersionRead extends FeePolicyVersion {
  academic_year_name: string | null;
  cohort_grade_level_name: string | null;
  school_name: string | null;
  /** Get only: a batch of this version needs one of these terms. */
  requires_term?: boolean;
  /** Get only, drafts: who would be billed what (FR-019.i). */
  billing_notes?: string[];
  term_choices?: { id: string; name: string }[];
}

/** FeePolicyPageResponseDto: keyset page with the declared `meta`. */
export interface FeePolicyPage {
  data: FeePolicyVersionRead[];
  meta: {
    total: number;
    limit: number;
    hasMore: boolean;
    nextCursor: string | null;
  };
}

/** FeePolicyListQueryDto. `after` is the opaque `meta.nextCursor`. */
export interface FeePolicyListQuery {
  academic_year_id?: string;
  status?: FeePolicyStatus;
  limit: number;
  after?: string;
}

/** Editable draft columns shared by create and update (FeePolicyDraftFieldsDto). */
export interface FeePolicyDraftFields {
  cohort_grade_level_id?: string | null;
  cohort_all_grades?: boolean;
  currency?: string | null;
  due_rule?: FeePolicyDueRule | null;
  due_offset?: number | null;
  discount_precedence?: string[];
  fee_structure_ids?: string[];
  fee_item_ids?: string[];
}

/** CreateFeePolicyDto. Scope is fixed at creation. */
export interface FeePolicyCreateInput extends FeePolicyDraftFields {
  name: string;
  academic_year_id: string;
  organization_id?: string | null;
}

/**
 * UpdateFeePolicyDto fields. The draft revision the caller last read is the
 * compare-and-set (`expected_revision`, passed beside these); tenant, year and
 * school are not accepted on an update.
 */
export interface FeePolicyUpdateInput extends FeePolicyDraftFields {
  name?: string;
}

/** POST fee-policy-drafts/:id/publish (PublishFeePolicyDto). */
export interface FeePolicyPublishInput {
  expected_revision: number;
}

export type ObligationItemOutcome = 'pending' | 'issued' | 'refused';

export type ObligationRefusalReason =
  | 'missing_currency'
  | 'duplicate_payer_linkage'
  | 'no_payer_linkage'
  | 'stale_enrollment'
  | 'student_out_of_scope'
  | 'existing_obligation'
  | 'no_applicable_fee'
  | 'withdrawn_membership_old_row_enrolled'
  | string;

/**
 * FinanceObligationItemResponseDto: one learner's outcome. `pending` is the
 * declared word for unfinished; an item is never shown with an invented
 * amount or payer.
 */
export interface ObligationBatchItem {
  id: string;
  sequence: number;
  item_intent_id: string;
  student_id: string;
  outcome: ObligationItemOutcome;
  refusal_reason: ObligationRefusalReason | null;
  already_billed_lines?: string[];
  invoice_id: string | null;
  amount: string | null;
  currency: string | null;
}

/** FinanceObligationItemPageDto: the item cursor is the last numeric sequence. */
export interface ObligationItemPage {
  data: ObligationBatchItem[];
  next_cursor: number | null;
  complete: boolean;
}

export type ObligationBatchStatus = 'running' | 'completed';

/** FinanceObligationBatchResponseDto: per-outcome counts, never an item list. */
export interface ObligationBatch {
  school_name?: string;
  id: string;
  organization_id: string;
  fee_policy_version_id: string;
  academic_year_id: string;
  term_id: string | null;
  currency: string | null;
  issue_date: string;
  due_date: string;
  item_count: number;
  status: ObligationBatchStatus;
  counts: { pending: number; issued: number; refused: number };
  /** Always false: issuing an obligation never settles it. */
  settled: false;
}

/** FinanceAdjustmentsMoneyDto: exact decimal, its currency and minor units. */
export interface SettlementMoney {
  amount: string;
  amount_minor: string;
  currency: string;
  exponent: number;
}

export type SettlementKind = 'cash' | 'bank';

/**
 * FinanceAdjustmentsSettlementResponseDto: one recorded settlement fact. It
 * carries no provider status and no derived allocation totals; the ledger
 * summary beside it is the only source of settled/allocated/unallocated.
 */
export interface Settlement {
  id: string;
  kind: SettlementKind;
  reference_namespace: string;
  reference: string;
  student_id: string;
  /** Null when the payer is recorded as text (exactly one of the two is set). */
  payer_ref: string | null;
  payer_text?: string | null;
  captured_on: string;
  money: SettlementMoney;
  proposed_obligation_id: string | null;
  unallocated: SettlementMoney;
  intent_id: string;
  replayed: boolean;
  created_at: string;
}

/** One explicit allocation line (FinanceLedgerAllocationLineDto). */
export interface AllocationLine {
  obligation_id: string;
  amount: string;
}

/**
 * FinanceLedgerAllocateDto: one currency and the actor's explicit lines.
 * There is no split rule, percentage or oldest-first behaviour.
 */
export interface AllocationInput {
  currency: string;
  lines: AllocationLine[];
}

/** FinanceLedgerSettlementSummaryDto: the ledger's own remaining value. */
export interface SettlementSummary {
  settlement_id: string;
  state: string;
  is_settled: boolean;
  currency: string;
  amount: string;
  allocated: string;
  returned: string;
  reserved: string;
  unallocated: string;
  /** Always null: no allocation policy is approved. */
  allocation_policy: null;
}

/** FinanceLedgerAllocationResponseDto: one allocation or unwind fact. */
export interface AllocationRecord {
  id: string;
  settlement_id: string;
  obligation_id: string;
  kind: 'allocate' | 'unwind';
  amount: string;
  currency: string;
  intent_id: string;
  cause_adjustment_id: string | null;
  created_at: string;
}

/** FinanceLedgerAllocateResponseDto. */
export interface AllocationResult {
  allocations: AllocationRecord[];
  settlement: SettlementSummary;
  replayed: boolean;
}

/** FinanceLedgerAllocationPageDto: allocation facts plus the settlement summary. */
export interface AllocationPage {
  data: AllocationRecord[];
  next_cursor: string | null;
  complete: boolean;
  settlement: SettlementSummary;
}
