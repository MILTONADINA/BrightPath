import { NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

const round2 = (n: unknown): number => Math.round((Number(n) || 0) * 100) / 100;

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
): Promise<void> {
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
  const outstanding = round2(
    round2(invoice.total_amount ?? 0) - round2(invoice.amount_paid ?? 0),
  );
  if (round2(amount) > outstanding && outstanding >= 0) {
    throw new BadRequestException(
      `Payment amount (${Number(amount)}) exceeds outstanding balance (${outstanding}). Maximum payable: ${outstanding}`,
    );
  }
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
  const paid = round2(post?.amount_paid ?? 0);
  const total = round2(post?.total_amount ?? 0);
  if (total > 0 && paid - total > 0.01) {
    throw new BadRequestException(
      `Payment would over-collect the invoice (paid ${paid} exceeds total ${total}); a concurrent payment may have settled it.`,
    );
  }
}
