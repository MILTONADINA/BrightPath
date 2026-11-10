import { Prisma } from '@prisma/client';
import { PayrollLine } from './payroll-calculation';
import { formatMinorUnits } from './payroll-money';

/**
 * Privacy controls (FR-027, FR-028). Aggregates are scoped to one tenant,
 * one school and the payroll purpose, and small cohorts are suppressed. The
 * disclosure threshold is a versioned policy input with no default; without it
 * aggregates refuse. Logs carry only operation, run id, outcome and correlation.
 */
export const PAYROLL_DISCLOSURE_RULE_MISSING =
  'payroll.disclosure_rule_missing';

export interface PayrollScope {
  tenantId: string;
  organizationId: string;
}

export interface PayrollRequester extends PayrollScope {
  purpose: string;
  /** Capabilities the actor holds on this run; the purpose must match one (FR-028). */
  capabilities: string[];
}

/** Capability that authorizes reading aggregates for a declared purpose (FR-028). */
export const PAYROLL_AGGREGATE_READ = 'PAYROLL_AGGREGATE_READ';
const PURPOSE_CAPABILITY = new Map<string, string>([
  ['payroll', PAYROLL_AGGREGATE_READ],
]);

export type AggregateOutcome =
  | { status: 'OK'; totals: Record<string, string>; employeeCount: number }
  | { status: 'SUPPRESSED'; reason: 'SMALL_COHORT' }
  | { status: 'DENIED' }
  | { status: 'REFUSED'; code: string };

export function payrollAggregate(input: {
  requester: PayrollRequester;
  run: PayrollScope;
  lines: PayrollLine[];
  minCohortSize: number | undefined;
}): AggregateOutcome {
  const sameScope =
    input.requester.tenantId === input.run.tenantId &&
    input.requester.organizationId === input.run.organizationId;
  // The declared purpose is only a label: a held capability for it authorizes.
  const required = PURPOSE_CAPABILITY.get(input.requester.purpose);
  if (
    !sameScope ||
    required === undefined ||
    !input.requester.capabilities.includes(required)
  ) {
    return { status: 'DENIED' };
  }
  if (input.minCohortSize === undefined) {
    return { status: 'REFUSED', code: PAYROLL_DISCLOSURE_RULE_MISSING };
  }
  const nets = input.lines.filter((l) => l.kind === 'NET');
  const employees = new Set(nets.map((l) => l.employeeId));
  if (employees.size < input.minCohortSize) {
    return { status: 'SUPPRESSED', reason: 'SMALL_COHORT' };
  }
  const totals: Record<string, Prisma.Decimal> = {};
  for (const line of nets) {
    totals[line.currency] = (
      totals[line.currency] ?? new Prisma.Decimal(0)
    ).plus(line.amount);
  }
  return {
    status: 'OK',
    employeeCount: employees.size,
    totals: Object.fromEntries(
      Object.entries(totals).map(([currency, sum]) => [
        currency,
        formatMinorUnits(sum, currency),
      ]),
    ),
  };
}

const SENSITIVE_TOKENS = [
  'amount',
  'gross',
  'salary',
  'base',
  'adjust',
  'account',
  'payee',
  'tax',
  'national',
  'bank',
  'iban',
  'pin',
  'deduction',
  'contribution',
];

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase().replace(/[^a-z]/g, '');
  return (
    normalized === 'net' ||
    SENSITIVE_TOKENS.some((token) => normalized.includes(token))
  );
}

/** Redact every compensation, bank, tax or identity value before it reaches a log. */
export function redactForLog(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => redactForLog(item));
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, inner]) => [
        key,
        isSensitiveKey(key) ? '[REDACTED]' : redactForLog(inner),
      ]),
    );
  }
  return value;
}

export interface PayrollLogEvent {
  operation: string;
  runId: string;
  outcome: string;
  correlationId: string;
}

/** The only fields a payroll log entry may carry. */
export function payrollLogFields(event: PayrollLogEvent): PayrollLogEvent {
  return {
    operation: event.operation,
    runId: event.runId,
    outcome: event.outcome,
    correlationId: event.correlationId,
  };
}
