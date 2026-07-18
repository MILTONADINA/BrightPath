import { NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import { setInvoiceStatusFromCurrentPaid } from './credit-invoice';
import { validateReconcileAmount } from './reconciliation-amount';

/**
 * Apply a single payment to a single invoice inside an existing transaction.
 * Extracted verbatim from ReconciliationMatchingService.applyPaymentToInvoice
 * so the service stays under the god-file line limit; logic is unchanged.
 */
export async function applyPaymentToInvoiceRun(
  tx: Prisma.TransactionClient,
  args: {
    paymentId: string;
    invoiceId: string;
    amount: number;
    tenantId: string;
  },
): Promise<boolean> {
  const { paymentId, invoiceId, amount, tenantId } = args;

  const payment = await tx.payments.findFirst({
    where: { id: paymentId, tenant_id: tenantId },
  });
  if (!payment) throw new NotFoundException(`Payment ${paymentId} not found`);

  const invoiceRecord = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId },
  });
  if (!invoiceRecord)
    throw new NotFoundException(`Invoice ${invoiceId} not found`);

  // Reject reconciling a terminal/written-off invoice (fast-fail pre-read).
  if (
    invoiceRecord.status &&
    TERMINAL_CREDIT_STATUSES.includes(
      String(invoiceRecord.status).toLowerCase(),
    )
  ) {
    throw new BadRequestException(
      `Invoice ${invoiceId} is ${invoiceRecord.status} and cannot be reconciled`,
    );
  }

  // Clamp caller amount to the paid amount and invoice open balance.
  const amt = validateReconcileAmount(amount, payment, invoiceRecord);

  // Idempotency: claim the payment only if not yet applied → no double-credit.
  // Returns false when the payment was already reconciled (invoice_id set) so
  // the caller can skip a duplicated side-effect (e.g. minting a 2nd credit note).
  const claimed = await tx.payments.updateMany({
    where: { id: paymentId, tenant_id: tenantId, invoice_id: null },
    data: { invoice_id: invoiceId },
  });
  if (claimed.count === 0) return false;

  // Atomic increment with terminal filter in WHERE (TOCTOU guard, R10-09);
  // 0 rows → skip recompute so a concurrent write-off isn't resurrected.
  const credited = await tx.invoices.updateMany({
    where: {
      id: invoiceId,
      tenant_id: tenantId,
      status: { notIn: TERMINAL_CREDIT_STATUSES },
    },
    data: { amount_paid: { increment: amt } },
  });
  if (credited.count > 0) {
    await setInvoiceStatusFromCurrentPaid(tx, tenantId, invoiceId);
  }
  return true;
}
