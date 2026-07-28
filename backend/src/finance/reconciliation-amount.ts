import { BadRequestException } from '@nestjs/common';

const round2 = (n: unknown): number => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Server-side guard for the amount applied to an invoice during reconciliation.
 *
 * The caller-supplied amount is never trusted: it must be a positive 2-dp sum
 * that cannot exceed what was actually paid (the tenant-scoped `payments` row),
 * nor the invoice's remaining balance (`total_amount - amount_paid`). The
 * engine's auto-match always derives amounts server-side (<= payment amount,
 * <= invoice total), so those paths pass; only an inflated manual
 * reconciliation amount is rejected.
 *
 * @returns the validated, 2-dp-rounded amount to increment.
 */
export function validateReconcileAmount(
  amount: number,
  payment: { amount: unknown },
  invoice: { amount_paid: unknown; total_amount: unknown },
): number {
  const amt = round2(amount);
  const paymentAmount = round2(payment.amount);
  const invoiceBalance = round2(
    round2(invoice.total_amount) - round2(invoice.amount_paid),
  );

  if (!Number.isFinite(amt) || amt <= 0) {
    throw new BadRequestException('Reconcile amount must be positive');
  }
  // Values are already rounded to stored cents, so ANY larger cent is excess.
  // The old `difference > 0.01` let exactly one extra cent through (and binary
  // float representation could make 100.01 - 100 slightly less than 0.01).
  if (amt > paymentAmount) {
    throw new BadRequestException(
      'Reconcile amount exceeds the payment amount',
    );
  }
  if (amt > invoiceBalance) {
    throw new BadRequestException(
      'Reconcile amount exceeds the invoice balance',
    );
  }
  return amt;
}
