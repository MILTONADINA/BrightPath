import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { invoiceStatusForPaid } from '../finance/invoice-status';

/**
 * R18-03: builds the Prisma `data` payload for a tenant-scoped invoice PATCH.
 *
 * The paid amount maps to the real `amount_paid` column (Decimal) on the
 * invoices model — NOT `paid_amount`, which lives only on the unrelated
 * payment_installments model. Writing `paid_amount` made Prisma reject the
 * whole update (unknown argument → 500), so the bursar/admin invoice update
 * never persisted.
 *
 * When the caller sets the paid amount, the canonical status is recomputed
 * from the new paid total vs total_amount (unless the caller also sent an
 * explicit status), so a "marked paid" PATCH cannot leave a stale status. A
 * tenant-scoped read both verifies the invoice belongs to the caller's tenant
 * (404 otherwise) and supplies total_amount.
 */
export async function buildInvoiceUpdateData(
  prisma: PrismaService,
  tenantId: string,
  id: string,
  data: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { amount_paid: rawPaid, ...rest } = data;
  if (rawPaid === undefined) {
    return { ...rest, updated_at: new Date() };
  }
  const invoice = await prisma.invoices.findFirst({
    where: { id, tenant_id: tenantId },
    select: { total_amount: true },
  });
  if (!invoice) {
    throw new NotFoundException('Invoice not found');
  }
  const newPaid = Math.round((Number(rawPaid) || 0) * 100) / 100;
  const total = Math.round((Number(invoice.total_amount) || 0) * 100) / 100;
  const updateData: Record<string, unknown> = {
    ...rest,
    amount_paid: newPaid,
    updated_at: new Date(),
  };
  // Caller-supplied status wins; otherwise derive it from the new paid total.
  if (rest.status === undefined) {
    updateData.status = invoiceStatusForPaid(newPaid, total);
  }
  return updateData;
}
