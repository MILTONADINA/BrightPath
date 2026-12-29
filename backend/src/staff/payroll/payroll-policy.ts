/**
 * Rule-set gate (FR-025, FR-026, US-29.1). A calculation resolves exactly one
 * approved, in-period, provenance-bearing rule set for the school's country.
 * Missing or expired inputs refuse with every gap listed; no sample constant is
 * ever substituted, because the code holds no tax, leave or pay values.
 */
export const PAYROLL_RULE_SET_UNAVAILABLE = 'payroll.rule_set_unavailable';

export const PAYROLL_RULE_KINDS = [
  'EARNING',
  'DEDUCTION',
  'TAX',
  'CONTRIBUTION',
] as const;
export type PayrollRuleKind = (typeof PAYROLL_RULE_KINDS)[number];

export interface PayrollRule {
  id: string;
  kind: PayrollRuleKind;
  /** Fraction of gross (e.g. "0.0500"); exclusive with flatAmount. */
  rate: string | null;
  /** Exact flat amount per pay period; exclusive with rate. */
  flatAmount: string | null;
}

export interface PayrollRoundingPolicy {
  minorUnits: number;
  mode: 'HALF_EVEN' | 'HALF_UP';
}

export interface PayrollRuleSet {
  id: string;
  organizationId: string | null;
  countryCode: string;
  currency: string;
  status: 'APPROVED' | 'DRAFT' | 'RETIRED';
  /** YYYY-MM-DD, school-local calendar. */
  effectiveFrom: string;
  effectiveTo: string | null;
  provenanceRef: string | null;
  /** The pay period the stored amounts belong to (D29-PERIOD-ONCE-004). */
  payFrequency?: 'MONTHLY';
  rounding: PayrollRoundingPolicy | null;
  coveredKinds: PayrollRuleKind[];
  rules: PayrollRule[];
}

export type PayrollRuleGapReason =
  | 'NO_APPROVED_RULE_SET'
  | 'EXPIRED'
  | 'NOT_YET_EFFECTIVE'
  | 'PROVENANCE_MISSING'
  | 'ROUNDING_MISSING'
  | 'FREQUENCY_UNSUPPORTED'
  | 'KIND_UNDECLARED';

export interface PayrollRuleGap {
  reason: PayrollRuleGapReason;
  ruleSetId: string | null;
  kind: PayrollRuleKind | null;
}

export interface PayrollRuleScope {
  organizationId: string;
  countryCode: string;
  currency: string;
  periodStart: string;
  periodEnd: string;
}

export type PayrollRuleResolution =
  | { ok: true; ruleSet: PayrollRuleSet }
  | {
      ok: false;
      code: typeof PAYROLL_RULE_SET_UNAVAILABLE;
      gaps: PayrollRuleGap[];
      manualRecovery: 'MANUAL_PAYROLL_FALLBACK';
    };

/**
 * Resolve the rule set for one school and pay period. Candidates must already
 * be tenant-scoped; this gate additionally matches organization_id with an
 * explicit predicate where NULL means tenant-wide, never a wildcard.
 */
export function resolvePayrollRuleSet(
  candidates: PayrollRuleSet[],
  scope: PayrollRuleScope,
): PayrollRuleResolution {
  const matching = candidates.filter(
    (candidate) =>
      candidate.countryCode === scope.countryCode &&
      candidate.currency === scope.currency &&
      (candidate.organizationId === null ||
        candidate.organizationId === scope.organizationId),
  );
  const approved = matching.filter((c) => c.status === 'APPROVED');
  const covering = approved.filter(
    (c) =>
      c.effectiveFrom <= scope.periodStart &&
      (c.effectiveTo === null || c.effectiveTo >= scope.periodEnd),
  );

  if (covering.length === 0) {
    return refuse(
      approved.length === 0
        ? [{ reason: 'NO_APPROVED_RULE_SET', ruleSetId: null, kind: null }]
        : approved.map((c) => ({
            reason:
              c.effectiveTo !== null && c.effectiveTo < scope.periodEnd
                ? 'EXPIRED'
                : 'NOT_YET_EFFECTIVE',
            ruleSetId: c.id,
            kind: null,
          })),
    );
  }

  const ruleSet = covering.sort((a, b) => a.id.localeCompare(b.id))[0];
  const gaps: PayrollRuleGap[] = [];
  if (!ruleSet.provenanceRef) {
    gaps.push({
      reason: 'PROVENANCE_MISSING',
      ruleSetId: ruleSet.id,
      kind: null,
    });
  }
  if (!ruleSet.rounding) {
    gaps.push({
      reason: 'ROUNDING_MISSING',
      ruleSetId: ruleSet.id,
      kind: null,
    });
  }
  for (const kind of PAYROLL_RULE_KINDS) {
    if (!ruleSet.coveredKinds.includes(kind)) {
      gaps.push({ reason: 'KIND_UNDECLARED', ruleSetId: ruleSet.id, kind });
    }
  }
  return gaps.length === 0 ? { ok: true, ruleSet } : refuse(gaps);
}

function refuse(gaps: PayrollRuleGap[]): PayrollRuleResolution {
  return {
    ok: false,
    code: PAYROLL_RULE_SET_UNAVAILABLE,
    gaps,
    manualRecovery: 'MANUAL_PAYROLL_FALLBACK',
  };
}
