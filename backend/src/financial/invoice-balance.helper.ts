import { Prisma } from '@prisma/client';

/**
 * R77: the `invoices.balance` column is a create-time generated DEFAULT
 * `(total_amount - amount_paid)` that the Prisma payment paths NEVER decrement —
 * payments only `increment` `amount_paid`. So reading the stored `balance`
 * OVERSTATES what is owed: a fully-paid invoice still reports its full original
 * balance. The maintained ledger is `amount_paid`; outstanding is ALWAYS
 * `total_amount - amount_paid` (Decimal math, no JS float drift), clamped at 0
 * for overpayment. Mirrors the platform-revenue outstanding fix (R74,
 * platform-revenue-billing.service.ts) and the invoices-analytics pattern.
 *
 * Returns a shallow copy of each invoice row with `balance` overwritten by the
 * recomputed outstanding, so EVERY client (Flutter parent fee view, portal,
 * exports) sees the correct figure. The recomputed value is a plain `number`,
 * matching how the existing `balance` column serializes over JSON.
 */
export function withRecomputedBalance<
  T extends {
    total_amount: Prisma.Decimal | number;
    amount_paid?: Prisma.Decimal | number | null;
  },
>(invoice: T): T & { balance: number } {
  const outstanding = new Prisma.Decimal(invoice.total_amount).minus(
    invoice.amount_paid ?? 0,
  );
  return {
    ...invoice,
    balance: outstanding.isNegative() ? 0 : outstanding.toNumber(),
  };
}

/** Map {@link withRecomputedBalance} over a list of invoice rows. */
export function withRecomputedBalances<
  T extends {
    total_amount: Prisma.Decimal | number;
    amount_paid?: Prisma.Decimal | number | null;
  },
>(invoices: T[]): Array<T & { balance: number }> {
  return invoices.map(withRecomputedBalance);
}
