/**
 * D29-PERIOD-ONCE: a period is paid once per tenant and employer school. A
 * later run version supersedes the earlier ones, two unequal periods never
 * overlap, a run pays its share of the pay period and a period has one payment
 * channel. Every read names the tenant and the school.
 */
import { Prisma } from '@prisma/client';
import { derivePaymentState, type PaymentLedger } from './payroll-payment';
import { formatMinorUnits } from './payroll-money';
import {
  payrollCursorArgs,
  payrollIdCursor,
  readAllPayrollRows,
} from './payroll-complete-read.helper';
import { dateOnly, type PayrollDb } from './payroll-run-hydrate.helper';
import { PAYROLL_PAY_FREQUENCY } from './payroll-period-share';
import type { PayrollLine } from './payroll-calculation';
import {
  PAYROLL_RULE_SET_UNAVAILABLE,
  type PayrollRuleSet,
} from './payroll-policy';
import {
  type PayrollSandboxStore,
  refuse,
  type StoredPayrollRun,
} from './payroll-run-context';

export const PAYROLL_RUN_PERIOD_OVERLAP = 'payroll.run_period_overlap';
export const PAYROLL_PERIOD_CURRENCY_CONFLICT =
  'payroll.run_period_currency_conflict';
export const PAYROLL_PERIOD_ALREADY_INSTRUCTED =
  'payroll.period_already_instructed';
export const PAYROLL_RUN_PERIOD_INVALID = 'payroll.run_period_invalid';
export const PAYROLL_PERIOD_BANK_FILE_EXISTS =
  'payroll.period_bank_file_exists';

/**
 * Both dates exist and are in order. Compared as text, so an impossible date is
 * refused rather than moved into the next month.
 */
function requireRealPeriod(run: StoredPayrollRun): void {
  const { periodStart, periodEnd } = run.snapshot;
  const real = (day: string) => {
    const at = new Date(`${day}T00:00:00.000Z`);
    return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(day);
  };
  if (!real(periodStart) || !real(periodEnd) || periodStart > periodEnd) {
    throw refuse(422, PAYROLL_RUN_PERIOD_INVALID);
  }
}

/** A pay rule that does not say what period its amounts are for pays nothing. */
export function requirePayFrequency(ruleSet: PayrollRuleSet): void {
  if (ruleSet.payFrequency === PAYROLL_PAY_FREQUENCY) return;
  throw refuse(422, PAYROLL_RULE_SET_UNAVAILABLE, {
    gaps: [
      {
        reason: 'FREQUENCY_UNSUPPORTED',
        ruleSetId: ruleSet.id,
        kind: null,
      },
    ],
    manualRecovery: 'MANUAL_PAYROLL_FALLBACK',
  });
}

/**
 * Called inside the transaction that writes a new run, before it writes. The
 * advisory lock makes two freezes of one school take turns, so the second one
 * sees the first one's row (D29-PERIOD-ONCE-002).
 */
export async function holdPayrollPeriod(
  db: PayrollDb,
  run: StoredPayrollRun,
): Promise<void> {
  const key = `payroll-period:${run.tenantId}:${run.organizationId}`;
  await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  const start = dateOnly(run.snapshot.periodStart);
  const end = dateOnly(run.snapshot.periodEnd);
  const unequal = await db.payroll_runs.findFirst({
    where: {
      tenant_id: run.tenantId,
      organization_id: run.organizationId,
      period_start: { lte: end },
      period_end: { gte: start },
      OR: [{ period_start: { not: start } }, { period_end: { not: end } }],
    },
    select: { id: true },
  });
  if (unequal) throw refuse(409, PAYROLL_RUN_PERIOD_OVERLAP);
  requireRealPeriod(run);
}

/** A bank file of any run of the period, this one included. */
async function periodHasBankFile(
  store: PayrollSandboxStore,
  run: StoredPayrollRun,
): Promise<boolean> {
  if (run.exports.length > 0) return true;
  const scope = {
    tenantId: run.tenantId,
    organizationIds: [run.organizationId],
  };
  for (const other of await store.repository.overlappingRuns(run)) {
    const stored = await store.find(scope, other.id);
    if ((stored?.exports.length ?? 0) > 0) return true;
  }
  return false;
}

/**
 * What the other runs already instructed, for a version about to instruct
 * something new. A bank file of the period refuses it (D29-PERIOD-ONCE-005).
 */
export async function admitInstructions(
  store: PayrollSandboxStore,
  run: StoredPayrollRun,
): Promise<Map<string, Prisma.Decimal>> {
  const committed = await instructedElsewhere(store, run);
  requireRealPeriod(run);
  requirePayFrequency(run.ruleSet);
  if (await periodHasBankFile(store, run)) {
    throw refuse(409, PAYROLL_PERIOD_BANK_FILE_EXISTS);
  }
  return committed;
}

/**
 * The NET lines less what is already instructed for each employee; an employee
 * with nothing left has no line.
 */
export function owedNetLines(
  run: StoredPayrollRun,
  instructed: ReadonlyMap<string, Prisma.Decimal>,
): PayrollLine[] {
  return (run.calculation?.lines ?? [])
    .filter((l) => l.kind === 'NET')
    .flatMap((l) => {
      const prior = instructed.get(l.employeeId);
      if (!prior) return [l];
      const owed = new Prisma.Decimal(l.amount).minus(prior);
      if (owed.lessThanOrEqualTo(0)) return [];
      return [{ ...l, amount: formatMinorUnits(owed, l.currency) }];
    });
}

/**
 * The lines a new bank file lists: each net less its live instructed value, on
 * this version and the others (D29-PERIOD-ONCE-003). One file per period (-005).
 */
export async function admitBankFile(
  store: PayrollSandboxStore,
  run: StoredPayrollRun,
): Promise<PayrollLine[]> {
  const instructed = await instructedElsewhere(store, run);
  for (const ledger of run.ledgers) {
    addLive(instructed, run, ledger);
  }
  requireRealPeriod(run);
  requirePayFrequency(run.ruleSet);
  if (await periodHasBankFile(store, run)) {
    throw refuse(409, PAYROLL_PERIOD_BANK_FILE_EXISTS);
  }
  const owed = owedNetLines(run, instructed);
  if (instructed.size > 0 && owed.length === 0) {
    throw refuse(409, PAYROLL_PERIOD_ALREADY_INSTRUCTED);
  }
  return owed;
}

/** Counts one instruction's value unless it was returned (FR-008). */
function addLive(
  committed: Map<string, Prisma.Decimal>,
  run: StoredPayrollRun,
  ledger: PaymentLedger,
): void {
  if (derivePaymentState(ledger) === 'RETURNED') return;
  const { instruction } = ledger;
  if (instruction.currency !== run.currency) {
    throw refuse(409, PAYROLL_PERIOD_CURRENCY_CONFLICT);
  }
  const prior = committed.get(instruction.employeeId) ?? new Prisma.Decimal(0);
  committed.set(instruction.employeeId, prior.plus(instruction.amount));
}

/**
 * The value per employee already instructed for this run's period by the other
 * runs of it. A returned instruction releases its amount (FR-008).
 */
async function instructedElsewhere(
  store: PayrollSandboxStore,
  run: StoredPayrollRun,
): Promise<Map<string, Prisma.Decimal>> {
  const { periodStart, periodEnd } = run.snapshot;
  const overlapping = await store.repository.overlappingRuns(run);
  const committed = new Map<string, Prisma.Decimal>();
  const scope = {
    tenantId: run.tenantId,
    organizationIds: [run.organizationId],
  };
  for (const other of overlapping) {
    const stored = await store.find(scope, other.id);
    const live = (stored?.ledgers ?? []).filter(
      (l) => derivePaymentState(l) !== 'RETURNED',
    );
    if (live.length === 0) continue;
    // Only a row stored before D29-PERIOD-ONCE-002 can be unequal here.
    if (other.periodStart !== periodStart || other.periodEnd !== periodEnd) {
      throw refuse(409, PAYROLL_RUN_PERIOD_OVERLAP);
    }
    for (const ledger of live) addLive(committed, run, ledger);
  }
  return committed;
}

/** The other runs of the school whose period touches this run's period. */
export async function readOverlappingRuns(
  db: PayrollDb,
  run: StoredPayrollRun,
): Promise<{ id: string; periodStart: string; periodEnd: string }[]> {
  const rows = await readAllPayrollRows(
    'payroll period runs',
    (take, c) =>
      db.payroll_runs.findMany({
        where: {
          tenant_id: run.tenantId,
          organization_id: run.organizationId,
          period_start: { lte: dateOnly(run.snapshot.periodEnd) },
          period_end: { gte: dateOnly(run.snapshot.periodStart) },
        },
        orderBy: { id: 'asc' },
        select: { id: true, period_start: true, period_end: true },
        take,
        ...payrollCursorArgs(c),
      }),
    payrollIdCursor,
  );
  return rows
    .filter((r) => r.id !== run.id)
    .map((r) => ({
      id: r.id,
      periodStart: r.period_start.toISOString().slice(0, 10),
      periodEnd: r.period_end.toISOString().slice(0, 10),
    }));
}
