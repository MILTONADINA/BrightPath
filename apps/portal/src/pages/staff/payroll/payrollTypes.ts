/**
 * Payroll wire types (feature 29). Shapes mirror the backend payroll services
 * (backend/src/staff/payroll/**). Money is always an exact decimal STRING plus
 * an ISO currency; the portal never converts it to a JS number.
 *
 * Fields marked optional on the run views come from the spec-table routes
 * (GET /payroll/runs, GET /payroll/runs/:id) that the backend group is adding;
 * a missing field renders "Not available", never zero.
 */

export type PayrollRunStatus =
  | 'DRAFT'
  | 'FROZEN'
  | 'CALCULATED'
  | 'APPROVED'
  | 'EXPORTED'
  | 'CLOSED';

export const PAYROLL_RUN_STATUSES: readonly PayrollRunStatus[] = [
  'DRAFT',
  'FROZEN',
  'CALCULATED',
  'APPROVED',
  'EXPORTED',
  'CLOSED',
];

export interface PayrollCurrencyTotal {
  currency: string;
  /** Exact decimal string at the currency's minor units. */
  net: string;
}

/** PayrollRunSummary (payroll-run-view.ts) plus optional list/detail fields. */
export interface PayrollRunSummary {
  runId: string;
  version: number;
  status: PayrollRunStatus;
  cohortDigest: string;
  calculationDigest: string | null;
  memberCount: number;
  periodStart?: string | null;
  periodEnd?: string | null;
  currency?: string | null;
  organizationId?: string | null;
  preparerId?: string | null;
  parentRunId?: string | null;
  /** Not in the list/detail responses today (they carry no money); shown as "Not available". */
  totals?: PayrollCurrencyTotal[] | null;
}

export interface PayrollRunPage {
  items: PayrollRunSummary[];
  /** Keyset cursor for the next page; null on the last page. */
  nextCursor: string | null;
}

export type PayrollLineKind =
  | 'EARNING'
  | 'DEDUCTION'
  | 'TAX'
  | 'EMPLOYER_CONTRIBUTION'
  | 'NET';

export interface PayrollLine {
  employeeId: string;
  kind: PayrollLineKind;
  amount: string;
  currency: string;
  ruleId: string | null;
  sourceRef: string;
}

export interface PayrollCalculationPolicy {
  minorUnits: number;
  roundingMode: 'HALF_UP' | 'HALF_EVEN';
  effectiveFrom: string;
  effectiveTo: string | null;
}

export interface PayrollCalculationResult {
  cohortDigest: string;
  cohortVersion: number | null;
  ruleSetId: string;
  provenanceRef: string;
  currency: string;
  policy: PayrollCalculationPolicy;
  lines: PayrollLine[];
  contentDigest: string;
}

export interface PayrollCalculationResponse {
  run: PayrollRunSummary;
  result: PayrollCalculationResult;
  effects: Record<string, boolean>;
}

/** PayrollRunDetailResponseDto: state, digests and counts; no money, no payee data. */
export interface PayrollRunDetail extends PayrollRunSummary {
  approvalCurrent?: boolean;
  approvals?: Array<Pick<PayrollApproval, 'approverId' | 'runVersion' | 'cohortDigest' | 'calculationDigest' | 'approvedAt' | 'status'>>;
  exports?: Array<{ exportId: string; purpose: string; contentDigest: string; employeeCount: number }>;
  instructionCount?: number;
  correctionVersionCount?: number;
  calculation?: PayrollCalculationResult | null;
  versions?: PayrollRunVersion[] | null;
}

export interface PayrollApproval {
  runId: string;
  runVersion: number;
  approverId: string;
  cohortDigest: string;
  calculationDigest: string;
  approvedAt: string;
  status: 'APPROVED' | 'INVALIDATED';
  invalidatedReason: 'SOURCE_CHANGED' | null;
}

export interface PayrollApprovalResponse {
  approval: PayrollApproval;
  replay: boolean;
}

export interface PayrollPayslip {
  payslipId?: string;
  notice?: string;
  kind: 'PAYSLIP';
  employeeId: string;
  runId: string;
  runVersion: number;
  currency: string;
  calculationDigest: string;
  lines: Array<Pick<PayrollLine, 'kind' | 'amount' | 'ruleId' | 'sourceRef'>>;
  contentDigest: string;
}

export interface PayrollIssuedPayslip {
  payslipId: string;
  employeeId: string;
  contentDigest: string;
  replay?: boolean;
}

export interface PayrollPayslipIssueResponse {
  runId?: string;
  runVersion?: number;
  issued?: number;
  payslips: PayrollIssuedPayslip[];
  notice?: string;
}

/** PayrollPayslipListItemResponseDto ("My payslips"). */
export interface PayrollPayslipListItem {
  payslipId: string;
  runId: string;
  runVersion: number;
  employeeId: string;
  currency: string;
  calculationDigest: string;
  contentDigest: string;
  issuedAt: string;
}

export interface PayrollPayslipPage {
  items: PayrollPayslipListItem[];
  nextCursor: string | null;
}

/** PayrollBankFileMetadata (payroll-export.service.ts). */
export interface PayrollBankExport {
  exportId: string;
  runId: string;
  runVersion: number;
  purpose: string;
  currency: string;
  employeeCount: number;
  contentDigest: string;
  fileRef?: string | null;
  notice?: string;
}

/** Backend PaymentState (payroll-payment.ts): six distinct facts. */
export type PayrollPaymentState =
  | 'INSTRUCTED'
  | 'INDETERMINATE'
  | 'ACCEPTED'
  | 'SETTLED'
  | 'RETURNED'
  | 'UNRESOLVED';

export interface PayrollPaymentInstructionView {
  employeeId: string;
  /** Typed as string: an unknown future state must render as unknown, never as settled. */
  state: PayrollPaymentState | string;
  amount: string;
  currency: string;
}

export interface PayrollPaymentSummary {
  currencies: Array<{
    currency: string;
    instructed: string;
    accepted: string;
    settled: string;
  }>;
  unresolved: Array<{ currency: string; amount: string }>;
  instructions: PayrollPaymentInstructionView[];
}

export type PayrollCorrectionKind = 'LATE_RETURN' | 'RETROACTIVE_RULE' | 'OFF_CYCLE';

export const PAYROLL_CORRECTION_KINDS: readonly PayrollCorrectionKind[] = [
  'LATE_RETURN',
  'RETROACTIVE_RULE',
  'OFF_CYCLE',
];

export interface PayrollRunVersion {
  runId: string;
  version: number;
  parentRunId: string | null;
  approvedNet: string;
  currency: string;
  correctionId: string | null;
  status?: 'PENDING' | 'APPROVED';
  preparerId?: string;
  approverId?: string;
}

export interface PayrollHeadroom {
  currency: string;
  approvedNet: string;
  committed: string;
  remaining: string;
  returnedReleased: string;
}

export interface PayrollCorrectionResponse {
  version: PayrollRunVersion;
  replay: boolean;
  headroom: PayrollHeadroom;
}

/** PayrollInputIssue (payroll-money.ts); `source`/`fix` are accepted if the backend adds them. */
export interface PayrollInputIssue {
  code: string;
  path: string;
  reason: string;
  source?: string;
  fix?: string;
}

/** PayrollRuleGap (payroll-policy.ts). */
export interface PayrollRuleGap {
  reason: string;
  ruleSetId: string | null;
  kind: string | null;
}
