import { Prisma } from '@prisma/client';
import { payrollDigest } from './payroll-digest';
import {
  PAYROLL_AMOUNT_PATTERN,
  PAYROLL_INPUT_INVALID,
  ExactMoney,
  PayrollInputIssue,
  parseExactMoney,
  sumSingleCurrency,
} from './payroll-money';
import { PayrollRule, PayrollRuleSet } from './payroll-policy';
import { verifyLinesWithOracle } from './payroll-oracle-check';
import { type PayrollSharePeriod, shareOfPeriod } from './payroll-period-share';

/**
 * Exact pay calculation (FR-010, FR-012). Pure: it reads frozen inputs and an
 * approved rule set and returns lines plus a content digest. It never approves,
 * issues a payslip or export, initiates a payment or marks a wage settled.
 */
export type PayrollLineKind =
  'EARNING' | 'DEDUCTION' | 'TAX' | 'EMPLOYER_CONTRIBUTION' | 'NET';

export interface PayrollLine {
  employeeId: string;
  kind: PayrollLineKind;
  amount: string;
  currency: string;
  ruleId: string | null;
  sourceRef: string;
}

export interface PayrollMemberInput {
  employeeId: string;
  base: { amount?: unknown; currency?: unknown };
  adjustments: Array<{
    id: string;
    amount?: unknown;
    currency?: unknown;
  }>;
}

export interface PayrollCalculationInput {
  cohortDigest: string;
  /** Version of the frozen cohort snapshot the result binds (FR-010). */
  cohortVersion?: number;
  ruleSet: PayrollRuleSet;
  members: PayrollMemberInput[];
  /** The run's period; absent means one whole pay period (D29-PERIOD-ONCE-004). */
  period?: PayrollSharePeriod;
}

/** The rule, effective-date and rounding policy the result was computed under (FR-010). */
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

export type PayrollCalculationOutcome =
  | { ok: true; result: PayrollCalculationResult }
  | {
      ok: false;
      code: typeof PAYROLL_INPUT_INVALID;
      issues: PayrollInputIssue[];
    };

const RATE_PATTERN = /^(0|1|0\.\d{1,8})$/;

export function calculatePayroll(
  input: PayrollCalculationInput,
): PayrollCalculationOutcome {
  const { ruleSet } = input;
  if (!ruleSet.rounding) {
    throw new TypeError('calculation requires a resolved rounding policy');
  }
  const minor = ruleSet.rounding.minorUnits;
  const mode =
    ruleSet.rounding.mode === 'HALF_UP'
      ? Prisma.Decimal.ROUND_HALF_UP
      : Prisma.Decimal.ROUND_HALF_EVEN;
  const issues: PayrollInputIssue[] = [];
  const lines: PayrollLine[] = [];

  const ruleIssues = validateRules(ruleSet.rules);
  issues.push(...ruleIssues);

  for (const member of [...input.members].sort((a, b) =>
    a.employeeId.localeCompare(b.employeeId),
  )) {
    const memberResult = calculateMember(member, ruleSet, minor, mode);
    issues.push(...memberResult.issues);
    lines.push(...memberResult.lines);
  }

  if (issues.length > 0) {
    return { ok: false, code: PAYROLL_INPUT_INVALID, issues };
  }

  const sorted = lines.sort(compareLines);
  // FR-011: the independent BigInt oracle must agree with every line. A
  // disagreement fails closed as an input refusal; no unverified result leaves.
  const mismatches = verifyLinesWithOracle({
    lines: sorted,
    rules: ruleSet.rules,
    minorUnits: minor,
    mode: mode === Prisma.Decimal.ROUND_HALF_UP ? 'HALF_UP' : 'HALF_EVEN',
  });
  if (mismatches.length > 0) {
    return {
      ok: false,
      code: PAYROLL_INPUT_INVALID,
      issues: mismatches.map((m) => ({
        code: PAYROLL_INPUT_INVALID,
        path: `${m.employeeId}.${m.kind}`,
        reason: 'ORACLE_MISMATCH' as const,
      })),
    };
  }
  // The rules give one whole pay period; a run is owed its share of it. The
  // oracle above checks the whole-period lines, not the shares taken from them.
  const owed = input.period
    ? shareOfPeriod(sorted, input.period, minor)
    : sorted;
  const negative = owed.filter(
    (l) => l.kind === 'NET' && l.amount.startsWith('-'),
  );
  if (negative.length > 0) {
    return {
      ok: false,
      code: PAYROLL_INPUT_INVALID,
      issues: negative.map((l) => ({
        code: PAYROLL_INPUT_INVALID,
        path: `${l.employeeId}.net`,
        reason: 'NEGATIVE_PROHIBITED' as const,
      })),
    };
  }
  const result = {
    cohortDigest: input.cohortDigest,
    cohortVersion: input.cohortVersion ?? null,
    ruleSetId: ruleSet.id,
    provenanceRef: ruleSet.provenanceRef ?? '',
    currency: ruleSet.currency,
    policy: {
      minorUnits: minor,
      roundingMode: ruleSet.rounding.mode,
      effectiveFrom: ruleSet.effectiveFrom,
      effectiveTo: ruleSet.effectiveTo,
    },
    lines: owed,
  };
  // FR-010: the digest addresses every bound field, including the policy.
  return {
    ok: true,
    result: deepFreeze({ ...result, contentDigest: payrollDigest(result) }),
  };
}

/** The result is immutable once issued: replay returns the same frozen content. */
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function validateRules(rules: PayrollRule[]): PayrollInputIssue[] {
  const issues: PayrollInputIssue[] = [];
  for (const rule of rules) {
    const hasRate = rule.rate !== null;
    const hasFlat = rule.flatAmount !== null;
    if (hasRate === hasFlat) {
      issues.push({
        code: PAYROLL_INPUT_INVALID,
        path: `rule.${rule.id}`,
        reason: 'MALFORMED',
      });
    } else if (hasRate && !RATE_PATTERN.test(rule.rate ?? '')) {
      issues.push({
        code: PAYROLL_INPUT_INVALID,
        path: `rule.${rule.id}.rate`,
        reason: 'MALFORMED',
      });
    } else if (hasFlat && !PAYROLL_AMOUNT_PATTERN.test(rule.flatAmount ?? '')) {
      issues.push({
        code: PAYROLL_INPUT_INVALID,
        path: `rule.${rule.id}.flatAmount`,
        reason: 'MALFORMED',
      });
    }
  }
  return issues;
}

function calculateMember(
  member: PayrollMemberInput,
  ruleSet: PayrollRuleSet,
  minor: number,
  mode: Prisma.Decimal.Rounding,
): { issues: PayrollInputIssue[]; lines: PayrollLine[] } {
  const issues: PayrollInputIssue[] = [];
  const lines: PayrollLine[] = [];
  const who = member.employeeId;

  const base = parseExactMoney(member.base, 'NON_NEGATIVE', `${who}.base`);
  const earnings: Array<{ money: ExactMoney; ref: string; path: string }> = [];
  if (base.ok) {
    earnings.push({
      money: base.value,
      ref: `member:${who}:base`,
      path: `${who}.base`,
    });
  } else {
    issues.push(base.issue);
  }
  for (const adjustment of member.adjustments) {
    const path = `${who}.adjustments.${adjustment.id}`;
    const parsed = parseExactMoney(adjustment, 'SIGNED_CORRECTION', path);
    if (parsed.ok) {
      earnings.push({
        money: parsed.value,
        ref: `member:${who}:adj:${adjustment.id}`,
        path,
      });
    } else {
      issues.push(parsed.issue);
    }
  }
  for (const earning of earnings) {
    if (earning.money.currency !== ruleSet.currency) {
      // FR-014: never combined or converted; the offending input is named.
      issues.push({
        code: PAYROLL_INPUT_INVALID,
        path: earning.path,
        reason: 'CURRENCY_MISMATCH',
      });
    }
  }
  const adjustmentIds = member.adjustments.map((a) => a.id);
  for (const id of new Set(
    adjustmentIds.filter((id, i) => adjustmentIds.indexOf(id) !== i),
  )) {
    issues.push({
      code: PAYROLL_INPUT_INVALID,
      path: `${who}.adjustments.${id}`,
      reason: 'CONFLICTING',
    });
  }
  if (earnings.some((e) => e.money.amount.decimalPlaces() > minor)) {
    issues.push({
      code: PAYROLL_INPUT_INVALID,
      path: `${who}.precision`,
      reason: 'MALFORMED',
    });
  }
  if (issues.length > 0) {
    return { issues, lines };
  }

  for (const earning of earnings) {
    lines.push(
      line(who, 'EARNING', earning.money, ruleSet, null, earning.ref, minor),
    );
  }
  const gross = sumSingleCurrency(
    earnings.map((e) => e.money),
    ruleSet.currency,
    `${who}.gross`,
  );
  if (!gross.ok) return { issues: [...issues, gross.issue], lines: [] };
  if (gross.value.amount.isNegative()) {
    return {
      issues: [
        ...issues,
        {
          code: PAYROLL_INPUT_INVALID,
          path: `${who}.gross`,
          reason: 'NEGATIVE_PROHIBITED',
        },
      ],
      lines: [],
    };
  }

  let deductions = new Prisma.Decimal(0);
  for (const rule of ruleSet.rules) {
    const amount = ruleAmount(gross.value.amount, rule, minor, mode);
    const kind: PayrollLineKind =
      rule.kind === 'CONTRIBUTION'
        ? 'EMPLOYER_CONTRIBUTION'
        : rule.kind === 'TAX'
          ? 'TAX'
          : 'DEDUCTION';
    lines.push(
      line(
        who,
        kind,
        { amount, currency: ruleSet.currency },
        ruleSet,
        rule.id,
        `rule:${rule.id}`,
        minor,
      ),
    );
    if (rule.kind === 'DEDUCTION' || rule.kind === 'TAX') {
      deductions = deductions.plus(amount);
    }
  }

  const net = gross.value.amount.minus(deductions);
  if (net.isNegative()) {
    return {
      issues: [
        ...issues,
        {
          code: PAYROLL_INPUT_INVALID,
          path: `${who}.net`,
          reason: 'NEGATIVE_PROHIBITED',
        },
      ],
      lines: [],
    };
  }
  lines.push(
    line(
      who,
      'NET',
      { amount: net, currency: ruleSet.currency },
      ruleSet,
      null,
      `member:${who}:net`,
      minor,
    ),
  );
  return { issues, lines };
}

function ruleAmount(
  gross: Prisma.Decimal,
  rule: PayrollRule,
  minor: number,
  mode: Prisma.Decimal.Rounding,
): Prisma.Decimal {
  if (rule.flatAmount !== null) {
    return new Prisma.Decimal(rule.flatAmount).toDecimalPlaces(minor, mode);
  }
  return gross
    .times(new Prisma.Decimal(rule.rate ?? '0'))
    .toDecimalPlaces(minor, mode);
}

function line(
  employeeId: string,
  kind: PayrollLineKind,
  money: ExactMoney,
  ruleSet: PayrollRuleSet,
  ruleId: string | null,
  sourceRef: string,
  minor: number,
): PayrollLine {
  return {
    employeeId,
    kind,
    amount: money.amount.toFixed(minor),
    currency: ruleSet.currency,
    ruleId,
    sourceRef,
  };
}

function compareLines(a: PayrollLine, b: PayrollLine): number {
  return (
    a.employeeId.localeCompare(b.employeeId) ||
    a.kind.localeCompare(b.kind) ||
    (a.ruleId ?? '').localeCompare(b.ruleId ?? '') ||
    a.sourceRef.localeCompare(b.sourceRef)
  );
}
