/**
 * D29-PERIOD-ONCE: a period is paid once per tenant and employer school. A
 * later run version supersedes the earlier ones, two unequal periods never
 * overlap, a period is one calendar month and it has one payment channel. Every
 * read names the tenant and the school.
 */
import { Prisma } from '@prisma/client';
import { derivePaymentState } from './payroll-payment';
import {
  payrollCursorArgs,
  payrollIdCursor,
  readAllPayrollRows,
} from './payroll-complete-read.helper';
import { dateOnly, type PayrollDb } from './payroll-run-hydrate.helper';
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
export const PAYROLL_RUN_PERIOD_NOT_A_MONTH = 'payroll.run_period_not_a_month';
export const PAYROLL_PERIOD_BANK_FILE_EXISTS =
  'payroll.period_bank_file_exists';

/**
 * A stored pay amount carries no period basis, so a period is one whole
 * calendar month (D29-PERIOD-ONCE-004, PROVISIONAL). Compared as text, so an
 * impossible date is refused rather than moved into the next month.
 */
function requireCalendarMonth(run: StoredPayrollRun): void {
  const { periodStart, periodEnd } = run.snapshot;
  const [year, month] = periodStart.split('-').map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  if (!periodStart.endsWith('-01') || periodEnd !== lastDay) {
    throw refuse(422, PAYROLL_RUN_PERIOD_NOT_A_MONTH);
  }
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
  requireCalendarMonth(run);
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
  requireCalendarMonth(run);
  if (await periodHasBankFile(store, run)) {
    throw refuse(409, PAYROLL_PERIOD_BANK_FILE_EXISTS);
  }
  return committed;
}

/**
 * A new bank file lists whole net amounts, so the period must hold neither
 * live instructed value nor another file (D29-PERIOD-ONCE-003 and -005).
 */
export async function admitBankFile(
  store: PayrollSandboxStore,
  run: StoredPayrollRun,
): Promise<void> {
  const elsewhere = await instructedElsewhere(store, run);
  const here = run.ledgers.some((l) => derivePaymentState(l) !== 'RETURNED');
  if (here || elsewhere.size > 0) {
    throw refuse(409, PAYROLL_PERIOD_ALREADY_INSTRUCTED);
  }
  requireCalendarMonth(run);
  if (await periodHasBankFile(store, run)) {
    throw refuse(409, PAYROLL_PERIOD_BANK_FILE_EXISTS);
  }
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
    for (const { instruction } of live) {
      if (instruction.currency !== run.currency) {
        throw refuse(409, PAYROLL_PERIOD_CURRENCY_CONFLICT);
      }
      const prior =
        committed.get(instruction.employeeId) ?? new Prisma.Decimal(0);
      committed.set(instruction.employeeId, prior.plus(instruction.amount));
    }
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
