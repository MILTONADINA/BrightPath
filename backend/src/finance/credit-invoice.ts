import { Prisma } from '@prisma/client';
import { invoiceStatusForPaid } from './invoice-status';

type Tx = Prisma.TransactionClient;

/**
 * Credit a payment's amount to its invoice and recompute the invoice status,
 * tenant-scoped, inside the caller's transaction. Uses an atomic {increment}
 * to avoid lost updates when multiple payments post to the same invoice
 * concurrently (read-modify-write could drop one). No-op when the invoice is
 * not found under this tenant. Returns the recomputed status (or null).
 */
export async function creditInvoice(
  tx: Tx,
  tenantId: string,
  invoiceId: string,
  amount: Prisma.Decimal | number | string | null | undefined,
): Promise<string | null> {
  const invoice = await tx.invoices.findFirst({
    where: { id: invoiceId, tenant_id: tenantId },
    select: { amount_paid: true, total_amount: true },
  });
  if (!invoice) return null;

  const paymentAmount = Math.round((Number(amount) || 0) * 100) / 100;
  const newPaidAmount =
    Math.round(((Number(invoice.amount_paid) || 0) + paymentAmount) * 100) /
    100;
  const newStatus = invoiceStatusForPaid(
    newPaidAmount,
    Number(invoice.total_amount) || 0,
  );
  await tx.invoices.update({
    where: { id: invoiceId },
    data: { amount_paid: { increment: paymentAmount }, status: newStatus },
  });
  return newStatus;
}
