/**
 * D29-PERIOD-ONCE: a period is paid once per tenant and employer school. A
 * later run version supersedes the earlier ones, and two unequal periods never
 * overlap. Every read names the tenant and the school.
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
}

/**
 * The value per employee already instructed for this run's period by the other
 * runs of it. A returned instruction releases its amount (FR-008).
 */
export async function instructedElsewhere(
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
