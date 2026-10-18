import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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
  amount: Prisma.Decimal.Value,
  payment: { amount: unknown },
  invoice: { amount_paid: unknown; total_amount: unknown },
): Prisma.Decimal {
  const amt = new Prisma.Decimal(amount).toDecimalPlaces(2);
  const paymentAmount = new Prisma.Decimal(
    (payment.amount ?? 0) as Prisma.Decimal.Value,
  ).toDecimalPlaces(2);
  const invoiceBalance = new Prisma.Decimal(
    (invoice.total_amount ?? 0) as Prisma.Decimal.Value,
  )
    .minus((invoice.amount_paid ?? 0) as Prisma.Decimal.Value)
    .toDecimalPlaces(2);

  if (!amt.isFinite() || amt.lessThanOrEqualTo(0)) {
    throw new BadRequestException('Reconcile amount must be positive');
  }
  // Values are already rounded to stored cents, so ANY larger cent is excess.
  // The old `difference > 0.01` let exactly one extra cent through (and binary
  // float representation could make 100.01 - 100 slightly less than 0.01).
  if (amt.greaterThan(paymentAmount)) {
    throw new BadRequestException(
      'Reconcile amount exceeds the payment amount',
    );
  }
  if (amt.greaterThan(invoiceBalance)) {
    throw new BadRequestException(
      'Reconcile amount exceeds the invoice balance',
    );
  }
  return amt;
}
