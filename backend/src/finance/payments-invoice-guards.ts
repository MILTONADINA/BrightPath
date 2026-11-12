import { NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireExplicitCurrency } from './currency-default';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

/**
 * Pre-write guard for an invoice-linked payment (fast-fail, UX message). Runs
 * inside the create() transaction BEFORE the payment is inserted:
 *  - the invoice must exist, be in-tenant, and not soft-deleted;
 *  - the payment's student must match the invoice's (mismatched pairs pollute
 *    the ledger and disagree with the student/invoice relations);
 *  - the amount must not exceed the outstanding balance.
 * The outstanding check reads amount_paid BEFORE any increment, so under
 * concurrency it is advisory only — {@link assertNoOverCollection} is the
 * atomic backstop.
 */
export async function assertInvoicePayable(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
  studentId: string,
  amount: unknown,
): Promise<string> {
  const invoice = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId, deleted_at: null },
  });
  if (!invoice) {
    throw new NotFoundException('Invoice not found or has been deleted');
  }
  if (studentId !== invoice.student_id) {
    throw new BadRequestException(
      'Payment student_id does not match the invoice student',
    );
  }
  if (TERMINAL_CREDIT_STATUSES.includes(String(invoice.status).toLowerCase())) {
    throw new BadRequestException(
      'Cannot record a payment against a terminal invoice',
    );
  }
  const paymentMinor = minorUnitsFromMoney(amount);
  const totalMinor = minorUnitsFromMoney(invoice.total_amount ?? 0);
  const paidMinor = minorUnitsFromMoney(invoice.amount_paid ?? 0);
  if (paymentMinor === null || totalMinor === null || paidMinor === null) {
    throw new BadRequestException('Invoice or payment money is malformed');
  }
  const outstanding = totalMinor - paidMinor;
  if (paymentMinor > outstanding && outstanding >= 0n) {
    throw new BadRequestException(
      `Payment amount (${fixedMoneyFromMinorUnits(paymentMinor)}) exceeds outstanding balance (${fixedMoneyFromMinorUnits(outstanding)}). Maximum payable: ${fixedMoneyFromMinorUnits(outstanding)}`,
    );
  }
  // The payment row must inherit the invoice denomination. Letting Prisma apply
  // payments.currency's KES default credits (for example) an NGN invoice with a
  // KES-tagged payment, corrupting currency-based reconciliation and reporting.
  // FR-009: an invoice with no recorded unit is refused, never assumed KES.
  return requireExplicitCurrency(invoice.currency, 'invoice');
}

/**
 * Atomic overpayment backstop. The pre-check reads amount_paid BEFORE the
 * credit increment, so two concurrent create() calls for the same invoice both
 * pass it and both credit → over-collection (TOCTOU). The increment serializes
 * on the invoice row lock, so re-reading AFTER our own increment sees the true
 * post-serialization total; if a positive credit pushed paid past a positive
 * total, throw to roll the whole tx (payment insert + credit) back.
 */
export async function assertNoOverCollection(
  tx: Prisma.TransactionClient,
  tenantId: string,
  invoiceId: string,
): Promise<void> {
  const post = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId },
    select: { amount_paid: true, total_amount: true },
  });
  const paid = new Prisma.Decimal(post?.amount_paid ?? 0).toDecimalPlaces(2);
  const total = new Prisma.Decimal(post?.total_amount ?? 0).toDecimalPlaces(2);
  // Compare Decimal values directly: a `paid - total > 0.01` tolerance lets an
  // invoice be over-collected by exactly one cent, and binary float rounding
  // can make that hole even wider for values such as 0.03 versus 0.02.
  if (total.greaterThan(0) && paid.greaterThan(total)) {
    throw new BadRequestException(
      `Payment would over-collect the invoice (paid ${paid.toFixed(2)} exceeds total ${total.toFixed(2)}); a concurrent payment may have settled it.`,
    );
  }
}
