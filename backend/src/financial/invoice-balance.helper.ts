import { Prisma } from '@prisma/client';

/**
 * Exact Decimal balance used by invoice creates and every amount_paid writer.
 *
 * The live `invoices.balance` column has no generated expression/default, so
 * omitting it creates NULL and fee-reminder queries silently miss the family.
 * Keep the subtraction in Prisma.Decimal because @db.Decimal values serialize
 * as strings and JS float arithmetic can lose cents.
 */
export function deriveInvoiceBalance(
  totalAmount: Prisma.Decimal | number | string,
  amountPaid: Prisma.Decimal | number | string | null = 0,
): Prisma.Decimal {
  return new Prisma.Decimal(totalAmount).minus(amountPaid ?? 0);
}

/**
 * R77: derive reads from the authoritative ledger as well as maintaining the
 * stored balance on writes. This keeps legacy NULL/stale rows correct until all
 * reads have crossed an application write. Outstanding is always total_amount
 * - amount_paid (Decimal math, no JS float drift), clamped at 0 for overpayment.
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
  const outstanding = deriveInvoiceBalance(
    invoice.total_amount,
    invoice.amount_paid,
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
