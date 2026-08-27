import { Prisma } from '@prisma/client';
import { canonicalReconciliationCurrency } from './reconciliation-currency';
import {
  type InvoiceApplication,
  invoiceRemainingBalance,
} from './reconciliation-multi-apply';
import type { InvoiceCandidate } from './reconciliation-matching.types';

/** Build an exact, currency-safe split only when it consumes the full payment. */
export function planFullPaymentAllocation(
  payment: { amount: Prisma.Decimal; currency: string | null },
  candidates: InvoiceCandidate[],
): InvoiceApplication[] | null {
  let remaining = new Prisma.Decimal(payment.amount);
  const applications: InvoiceApplication[] = [];
  for (const invoice of candidates) {
    if (remaining.lessThanOrEqualTo(0)) break;
    if (
      canonicalReconciliationCurrency(invoice.currency) !==
      canonicalReconciliationCurrency(payment.currency)
    ) {
      continue;
    }
    const balance = invoiceRemainingBalance(invoice);
    if (balance.lessThanOrEqualTo(0)) continue;
    const amount = Prisma.Decimal.min(remaining, balance);
    applications.push({ invoiceId: invoice.id, amount: amount.toFixed(2) });
    remaining = remaining.minus(amount);
  }

  return remaining.equals(0) ? applications : null;
}
