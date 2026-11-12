import { Prisma } from '@prisma/client';
import { formatMinorUnits } from './payroll-money';
import { derivePaymentState } from './payroll-payment';
import type { StoredPayrollRun } from './payroll-run-context';

/**
 * Accepted and settled value are reported separately, per currency (FR-030).
 * Unresolved value stays visible per currency (FR-022); no total ever combines
 * two currencies.
 */
export function summarizePayments(run: StoredPayrollRun) {
  const totals = new Map<
    string,
    {
      instructed: Prisma.Decimal;
      accepted: Prisma.Decimal;
      settled: Prisma.Decimal;
    }
  >();
  const unresolved = new Map<string, Prisma.Decimal>();
  const instructions = run.ledgers.map((ledger) => {
    const state = derivePaymentState(ledger);
    const { currency, amount, employeeId } = ledger.instruction;
    const t = totals.get(currency) ?? {
      instructed: new Prisma.Decimal(0),
      accepted: new Prisma.Decimal(0),
      settled: new Prisma.Decimal(0),
    };
    const value = new Prisma.Decimal(amount);
    t.instructed = t.instructed.plus(value);
    if (state === 'ACCEPTED') t.accepted = t.accepted.plus(value);
    if (state === 'SETTLED') t.settled = t.settled.plus(value);
    if (state === 'UNRESOLVED') {
      unresolved.set(
        currency,
        (unresolved.get(currency) ?? new Prisma.Decimal(0)).plus(value),
      );
    }
    totals.set(currency, t);
    return { employeeId, state, amount, currency };
  });
  return {
    currencies: [...totals.entries()].map(([currency, t]) => ({
      currency,
      instructed: formatMinorUnits(t.instructed, currency),
      accepted: formatMinorUnits(t.accepted, currency),
      settled: formatMinorUnits(t.settled, currency),
    })),
    unresolved: [...unresolved.entries()].map(([currency, amount]) => ({
      currency,
      amount: formatMinorUnits(amount, currency),
    })),
    instructions,
  };
}
