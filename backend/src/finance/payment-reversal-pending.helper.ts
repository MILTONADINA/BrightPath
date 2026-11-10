import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { pendingReversalPage } from './payment-reversal-scope.helper';

export interface ListPendingPaymentReversalsArgs {
  tenantId: string;
  actorUserId: string;
  actorScope?: ActorOrganizationScope;
  limit: number;
  offset: number;
}

/**
 * One page of requests an approver may decide. Ids are scoped by tenant and
 * school in payment-reversal-scope.helper; the rows then load under the same
 * read transaction so the page and its total are one snapshot.
 */
export async function listPendingPaymentReversals(
  prisma: PrismaService,
  args: ListPendingPaymentReversalsArgs,
) {
  const { tenantId, limit, offset } = args;
  return prisma.$transaction(async (tx) => {
    const { ids, total } = await pendingReversalPage(tx, args);
    const rows = ids.length
      ? await tx.payment_reversals.findMany({
          where: { id: { in: ids }, tenant_id: tenantId },
        })
      : [];
    const byId = new Map(rows.map((row) => [row.id, row]));
    const ordered = ids.flatMap((id) => {
      const row = byId.get(id);
      return row ? [row] : [];
    });
    const paymentIds = [...new Set(ordered.map((row) => row.payment_id))];
    const payments = paymentIds.length
      ? await tx.payments.findMany({
          where: { id: { in: paymentIds }, tenant_id: tenantId },
          select: { id: true, invoice_id: true },
        })
      : [];
    const invoiceIdByPayment = new Map(
      payments.map((payment) => [payment.id, payment.invoice_id]),
    );
    const invoiceIds = [
      ...new Set(
        [...invoiceIdByPayment.values()].filter(
          (id): id is string => id !== null,
        ),
      ),
    ];
    const invoices = invoiceIds.length
      ? await tx.invoices.findMany({
          where: { id: { in: invoiceIds }, tenant_id: tenantId },
          select: { id: true, currency: true },
        })
      : [];
    const currencyByInvoice = new Map(
      invoices.map((invoice) => [invoice.id, invoice.currency]),
    );
    const items = ordered.map((row) => {
      const invoiceId = invoiceIdByPayment.get(row.payment_id) ?? null;
      return {
        ...row,
        invoice_id: invoiceId,
        invoice_currency: invoiceId
          ? (currencyByInvoice.get(invoiceId) ?? null)
          : null,
      };
    });
    return { items, total, limit, offset };
  });
}
