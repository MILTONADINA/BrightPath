/**
 * D29-PERIOD-ONCE-004: a stored pay amount belongs to one pay period, a
 * calendar month. A run is owed only the share of the months it covers.
 */
import { Prisma } from '@prisma/client';
import type { PayrollLine } from './payroll-calculation';

/** The only frequency a pay rule may name (PROVISIONAL). */
export const PAYROLL_PAY_FREQUENCY = 'MONTHLY';

export interface PayrollSharePeriod {
  periodStart: string;
  periodEnd: string;
}

/** Days [from, to] of a month of `days` days; `from` counts days before them. */
interface MonthSlice {
  from: number;
  to: number;
  days: number;
}

/** Room for a numeric(20,4) amount times a day count without rounding. */
const Exact = Prisma.Decimal.clone({ precision: 40 });

function monthSlices(period: PayrollSharePeriod): MonthSlice[] {
  const start = new Date(`${period.periodStart}T00:00:00.000Z`);
  const end = new Date(`${period.periodEnd}T00:00:00.000Z`);
  const slices: MonthSlice[] = [];
  let year = start.getUTCFullYear();
  let month = start.getUTCMonth();
  let from = start.getUTCDate() - 1;
  const last = end.getUTCFullYear() * 12 + end.getUTCMonth();
  while (year * 12 + month <= last) {
    const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const to = year * 12 + month === last ? end.getUTCDate() : days;
    slices.push({ from, to, days });
    from = 0;
    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
  }
  return slices;
}

/**
 * Owed through the last day less owed before the first, rounded down both
 * times, so adjacent slices of a month add up to the monthly figure exactly.
 */
function share(
  monthly: string,
  slices: MonthSlice[],
  minor: number,
): Prisma.Decimal {
  const amount = new Exact(monthly);
  return slices.reduce((total, { from, to, days }) => {
    const through = (day: number) =>
      amount
        .times(day)
        .dividedBy(days)
        .toDecimalPlaces(minor, Prisma.Decimal.ROUND_FLOOR);
    return total.plus(through(to).minus(through(from)));
  }, new Exact(0));
}

/**
 * Every line's share of the run's period. NET is computed from the shared
 * earning, deduction and tax lines, so a run's lines still add up.
 */
export function shareOfPeriod(
  lines: PayrollLine[],
  period: PayrollSharePeriod,
  minor: number,
): PayrollLine[] {
  const slices = monthSlices(period);
  const net = new Map<string, Prisma.Decimal>();
  const shared = lines.map((line) => {
    if (line.kind === 'NET') return line;
    const amount = share(line.amount, slices, minor);
    const sign =
      line.kind === 'EARNING'
        ? 1
        : line.kind === 'EMPLOYER_CONTRIBUTION'
          ? 0
          : -1;
    const prior = net.get(line.employeeId) ?? new Exact(0);
    net.set(line.employeeId, prior.plus(amount.times(sign)));
    return { ...line, amount: amount.toFixed(minor) };
  });
  return shared.map((line) =>
    line.kind === 'NET'
      ? {
          ...line,
          amount: (net.get(line.employeeId) ?? new Exact(0)).toFixed(minor),
        }
      : line,
  );
}
