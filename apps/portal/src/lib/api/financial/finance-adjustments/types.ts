/**
 * Feature 18 ledger wire types (settlements, corrections, reports, exports),
 * mirrored by hand from the backend DTOs in
 * `backend/src/finance-adjustments/dto/*.ts`. `backend/openapi.json` is not
 * regenerated in this phase, so no generated projection exists yet; when it
 * does, these types are replaced by it (CLAUDE.md rule 10), never the reverse.
 *
 * Money is always an exact decimal string with its currency (FR-009). No field
 * here is a float and no helper in this folder adds amounts together.
 */

/** FinanceAdjustmentsMoneyDto */
export interface FinanceAdjustmentsMoney {
  amount: string;
  amount_minor: string;
  currency: string;
  exponent: number;
}

/** Every effectful response reports whether it replayed an earlier intent. */
export interface FinanceAdjustmentsReplayable {
  replayed: boolean;
}

// --- Settlements -----------------------------------------------------------

export const SETTLEMENT_KINDS = ['cash', 'bank'] as const;
export type SettlementKind = (typeof SETTLEMENT_KINDS)[number];

/** Each kind owns its own reference namespace (server-defined mapping). */
export const SETTLEMENT_NAMESPACE: Readonly<Record<SettlementKind, string>> =
  Object.freeze({ cash: 'cash_receipt', bank: 'bank_reference' });

/** FinanceAdjustmentsRecordSettlementDto without intent and namespace. */
export interface RecordSettlementInput {
  kind: SettlementKind;
  reference: string;
  student_id: string;
  /** PAYER-TEXT-1: as written on the receipt; it identifies nobody. */
  payer_text: string;
  captured_on: string;
  amount: string;
  currency: string;
  custody_evidence_ref: string;
  proposed_obligation_id?: string;
}

/** FinanceAdjustmentsSettlementResponseDto */
export interface SettlementRecord extends FinanceAdjustmentsReplayable {
  id: string;
  kind: string;
  reference_namespace: string;
  reference: string;
  student_id: string;
  /** Null when the payer is recorded as text (exactly one of the two is set). */
  payer_ref: string | null;
  payer_text: string | null;
  captured_on: string;
  money: FinanceAdjustmentsMoney;
  proposed_obligation_id: string | null;
  unallocated: FinanceAdjustmentsMoney;
  intent_id: string;
  created_at: string;
}

// --- Corrections -----------------------------------------------------------

export const CORRECTION_KINDS = [
  'reversal',
  'refund',
  'credit',
  'waiver',
  'write_off',
] as const;
export type CorrectionKind = (typeof CORRECTION_KINDS)[number];

/** FinanceAdjustmentsPrepareCorrectionDto without intent. */
export interface PrepareCorrectionInput {
  source_id: string;
  prior_correction_id?: string;
  kind: CorrectionKind;
  amount: string;
  currency: string;
  base_version: number;
  reason: string;
  evidence_ref: string;
  destination_ref?: string;
}

export const CORRECTION_DECISIONS = ['approved', 'refused'] as const;
export type CorrectionDecision = (typeof CORRECTION_DECISIONS)[number];

/** FinanceAdjustmentsDecideCorrectionDto without intent. */
export interface DecideCorrectionInput {
  decision: CorrectionDecision;
  note?: string;
}

/** FinanceAdjustmentsLedgerEntryDto */
export interface LedgerEntry {
  account: string;
  amount_minor: string;
}

export type CorrectionState = 'pending_approval' | 'approved' | 'refused';

/** FinanceAdjustmentsCorrectionResponseDto */
export interface CorrectionRecord extends FinanceAdjustmentsReplayable {
  id: string;
  source_id: string;
  prior_correction_id: string | null;
  kind: string;
  money: FinanceAdjustmentsMoney;
  base_version: number;
  state: string;
  entries: LedgerEntry[];
  prepared_by: string;
  decided_by: string | null;
}

/** FinanceAdjustmentsCorrectionListQueryDto */
export interface CorrectionListQuery {
  status?: CorrectionState;
  after?: string;
  limit?: number;
}

/** FinanceAdjustmentsCorrectionSummaryDto (no payer, learner or reason). */
export interface CorrectionSummary {
  id: string;
  source_id: string;
  kind: string;
  money: FinanceAdjustmentsMoney;
  state: string;
  prepared_by: string;
  caller_is_preparer: boolean;
  created_at: string;
}

/** FinanceAdjustmentsCorrectionListResponseDto */
export interface CorrectionListPage {
  items: CorrectionSummary[];
  next_cursor: string | null;
  completeness: string;
}

/** FinanceAdjustmentsCorrectionDetailDto */
export interface CorrectionDetail extends CorrectionRecord {
  reason: string;
  evidence_ref: string;
  destination_ref: string | null;
  created_at: string;
  decided_at: string | null;
  decision_note: string | null;
  source_remaining: FinanceAdjustmentsMoney;
  source_version: number;
  caller_is_preparer: boolean;
}

// --- Reports and exports ---------------------------------------------------

export const REPORT_KINDS = ['settlements'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];

/** FinanceAdjustmentsReportQueryDto */
export interface LedgerReportQuery {
  as_of?: string;
  after?: string;
  limit?: number;
  payer_ref?: string;
  student_id?: string;
}

/** FinanceAdjustmentsCurrencyGroupDto */
export interface ReportCurrencyGroup {
  currency: string;
  settled: FinanceAdjustmentsMoney;
  approved_adjustments: FinanceAdjustmentsMoney;
  net_settled: FinanceAdjustmentsMoney;
  pending_adjustments: FinanceAdjustmentsMoney;
  /** Untracked today: the server sends null, never a zero. */
  disputed: FinanceAdjustmentsMoney | null;
  /** Untracked today: the server sends null, never a zero. */
  indeterminate: FinanceAdjustmentsMoney | null;
}

/** FinanceAdjustmentsReportRowDto */
export interface ReportRow {
  settlement_id: string;
  kind: string;
  reference: string;
  payer_ref: string | null;
  payer_text: string | null;
  captured_on: string;
  money: FinanceAdjustmentsMoney;
}

/** FinanceAdjustmentsReportResponseDto */
export interface LedgerReport {
  as_of: string;
  source_version: string;
  cohort_digest: string;
  settlement_count: number;
  currency_groups: ReportCurrencyGroup[];
  untracked_states: string[];
  rows: ReportRow[];
  next_cursor: string | null;
  completeness: string;
}

/** FinanceAdjustmentsGenerateExportDto without intent. */
export interface GenerateExportInput {
  kind: ReportKind;
  as_of: string;
  purpose: string;
  irreversible_disclosure_acknowledged: true;
}

export type ExportState = 'ready' | 'expired' | 'revoked';

/** FinanceAdjustmentsExportResponseDto */
export interface ExportRecord extends FinanceAdjustmentsReplayable {
  id: string;
  state: string;
  as_of: string;
  cohort_digest: string;
  row_count: number;
  download_expires_at: string;
  disclosure: string;
}

/** FinanceAdjustmentsExportSnapshotDto */
export interface ExportSnapshot extends ExportRecord {
  currency_groups: ReportCurrencyGroup[];
  rows: ReportRow[];
}
