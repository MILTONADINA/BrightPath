/**
 * BPA-LIBRARY D2 — minor units, fine policy versions and assessment.
 *
 * Pure decisions only: no I/O, no clock, no tenant, secret or provider value.
 * Re-exported unchanged by ./graph-library-policy-helper, which documents the
 * boundary as a whole.
 */

// ---------------------------------------------------------------------------
// Money: exact minor units plus one currency, never floating point (SC-005).
// ---------------------------------------------------------------------------

/**
 * ISO 4217 minor-unit exponents (not CLDR display digits, which differ for a
 * few currencies such as SOS and MGA). Anything not listed has exponent 2. The
 * migration backfill uses the identical table.
 */
const EXPONENT_0 = new Set(
  'BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX UYI VND VUV XAF XOF XPF'.split(
    ' ',
  ),
);
const EXPONENT_3 = new Set('BHD IQD JOD KWD LYD OMR TND'.split(' '));
const EXPONENT_4 = new Set(['CLF', 'UYW']);

export function libraryCurrencyExponent(currency: string): number {
  if (EXPONENT_0.has(currency)) return 0;
  if (EXPONENT_3.has(currency)) return 3;
  if (EXPONENT_4.has(currency)) return 4;
  return 2;
}

export function formatMinorUnits(
  amountMinor: number, // justified: exact integer minor currency units (FR-009), never a float
  currency: string,
): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError('amountMinor must be an exact integer');
  }
  const exponent = libraryCurrencyExponent(currency);
  const sign = amountMinor < 0 ? '-' : '';
  const digits = String(Math.abs(amountMinor)).padStart(exponent + 1, '0');
  if (exponent === 0) return `${sign}${digits}`;
  return `${sign}${digits.slice(0, -exponent)}.${digits.slice(-exponent)}`;
}

// ---------------------------------------------------------------------------
// Fines: only under a school-signed policy version (LB-07), nothing defaulted.
// ---------------------------------------------------------------------------

export type LateAppealRule = 'REFUSE' | 'ACCEPT_FOR_REVIEW';

export interface FinePolicyVersion {
  readonly policyVersion: string;
  readonly currency: string;
  readonly capMinor: number;
  readonly appealWindowDays: number;
  readonly lateAppealRule: LateAppealRule;
  readonly approvedAt: Date;
  readonly approvedBy: string;
}

export type FinePolicyParse =
  { ok: true; policy: FinePolicyVersion } | { ok: false; reasons: string[] };

const MAX_MINOR = 2_000_000_000;

export function parseFinePolicyVersion(input: unknown): FinePolicyParse {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, reasons: ['POLICY_VERSION_REQUIRED'] };
  }
  const row = input as Record<string, unknown>;
  const reasons: string[] = [];
  const policyVersion =
    typeof row.policy_version === 'string' ? row.policy_version.trim() : '';
  if (policyVersion.length === 0 || policyVersion.length > 64) {
    reasons.push('POLICY_VERSION_REQUIRED');
  }
  const currency = typeof row.currency === 'string' ? row.currency : '';
  if (!/^[A-Z]{3}$/.test(currency)) reasons.push('CURRENCY_INVALID');
  const capMinor = row.cap_minor;
  if (
    typeof capMinor !== 'number' ||
    !Number.isInteger(capMinor) ||
    capMinor < 0 ||
    capMinor > MAX_MINOR
  ) {
    reasons.push('CAP_INVALID');
  }
  const windowDays = row.appeal_window_days;
  if (
    typeof windowDays !== 'number' ||
    !Number.isInteger(windowDays) ||
    windowDays < 0 ||
    windowDays > 365
  ) {
    reasons.push('APPEAL_WINDOW_INVALID');
  }
  const rule = row.late_appeal_rule;
  if (rule !== 'REFUSE' && rule !== 'ACCEPT_FOR_REVIEW') {
    reasons.push('LATE_RULE_INVALID');
  }
  const approvedAt =
    row.approved_at instanceof Date || typeof row.approved_at === 'string'
      ? new Date(row.approved_at)
      : null;
  if (approvedAt === null || Number.isNaN(approvedAt.getTime())) {
    reasons.push('NOT_APPROVED');
  }
  const approvedBy = typeof row.approved_by === 'string' ? row.approved_by : '';
  if (approvedBy.length === 0) reasons.push('APPROVER_REQUIRED');
  if (reasons.length > 0) return { ok: false, reasons };
  return {
    ok: true,
    policy: {
      policyVersion,
      currency,
      capMinor: capMinor as number,
      appealWindowDays: windowDays as number,
      lateAppealRule: rule as LateAppealRule,
      approvedAt: approvedAt as Date,
      approvedBy,
    },
  };
}

export type FineAssessmentRefusal =
  | 'AMOUNT_INVALID'
  | 'NO_APPROVED_POLICY_VERSION'
  | 'CURRENCY_MISMATCH'
  | 'SOURCE_NOT_ELIGIBLE'
  | 'SCOPE_MISMATCH'
  | 'NO_HEADROOM';

export type FineAssessmentPlan =
  | {
      ok: true;
      bind: {
        currency: string;
        policyVersion: string;
        sourceKind: 'LOAN' | 'LOSS';
        amountMinor: number; // justified: exact integer minor currency units (FR-009), never a float
        headroomRemainingMinor: number;
      };
      blocksReturn: false;
      blocksEducationalRecords: false;
    }
  | { ok: false; status: 422; reason: FineAssessmentRefusal };

const refuseFine = (reason: FineAssessmentRefusal): FineAssessmentPlan => ({
  ok: false,
  status: 422,
  reason,
});

/**
 * One exact obligation bound to currency, approved policy version, eligible
 * source and remaining headroom; anything else is a 422 and no obligation.
 */
export function planFineAssessment(input: {
  policy: unknown;
  schoolCurrency: string;
  requestCurrency: string;
  amountMinor: number; // justified: exact integer minor currency units (FR-009), never a float
  source: {
    kind: 'LOAN' | 'LOSS';
    reviewed: boolean;
    borrowerSameSchool: boolean;
  };
  assessedSoFarMinor: number;
}): FineAssessmentPlan {
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor < 1) {
    return refuseFine('AMOUNT_INVALID');
  }
  const parsed = parseFinePolicyVersion(input.policy);
  if (!parsed.ok) return refuseFine('NO_APPROVED_POLICY_VERSION');
  const { policy } = parsed;
  if (
    policy.currency !== input.schoolCurrency ||
    policy.currency !== input.requestCurrency
  ) {
    return refuseFine('CURRENCY_MISMATCH');
  }
  if (input.source.kind === 'LOSS' && !input.source.reviewed) {
    return refuseFine('SOURCE_NOT_ELIGIBLE');
  }
  if (!input.source.borrowerSameSchool) return refuseFine('SCOPE_MISMATCH');
  const remaining = policy.capMinor - input.assessedSoFarMinor;
  if (remaining <= 0 || input.amountMinor > remaining) {
    return refuseFine('NO_HEADROOM');
  }
  return {
    ok: true,
    bind: {
      currency: policy.currency,
      policyVersion: policy.policyVersion,
      sourceKind: input.source.kind,
      amountMinor: input.amountMinor,
      headroomRemainingMinor: remaining - input.amountMinor,
    },
    blocksReturn: false,
    blocksEducationalRecords: false,
  };
}
