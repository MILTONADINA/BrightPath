import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from '../finance/invoice-status';
import { sameCurrencyWhere } from '../finance/reconciliation-currency';
import { resolveTenantCurrency } from './financial-currency.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from '../finance/finance-organization-scope.helper';

/**
 * DB-side fee statistics in the tenant's configured currency.
 *
 * Invoice amounts are not comparable across currencies. Summing a KES 100 row
 * and a USD 100 row as the scalar "200" produces a dashboard number with no
 * valid monetary unit. A tenant has one configured reporting currency, so the
 * legacy scalar response is restricted to that unit (including NULL only for
 * KES, because KES is the invoices schema default).
 */
export async function feeStatsForTenant(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
  const currency = await resolveTenantCurrency(prisma, tenantId);
  const realStatuses: string[] = [...OUTSTANDING_INVOICE_STATUSES, 'paid'];
  const realWhere: Prisma.invoicesWhereInput = {
    tenant_id: tenantId,
    status: { in: realStatuses },
    deleted_at: null,
    ...sameCurrencyWhere(currency),
    ...invoiceOrganizationWhere(scope),
  };
  // Real obligations only (outstanding + paid); draft/refunded/cancelled excluded so a refunded (total_amount kept, amount_paid=0) or draft can't inflate totals. // prettier-ignore
  const totalInvoiced = await prisma.invoices.aggregate({
    where: realWhere,
    _sum: { total_amount: true },
  });
  // Collected = Σ invoice.amount_paid (ledger); a refund leaves the payment 'completed' (R18). // prettier-ignore
  const totalCollected = await prisma.invoices.aggregate({
    where: realWhere,
    _sum: { amount_paid: true },
  });
  const invoiceCounts = await prisma.invoices.groupBy({
    by: ['status'],
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      ...sameCurrencyWhere(currency),
      ...invoiceOrganizationWhere(scope),
    },
    _count: { id: true },
  });
  const totalInvoices = invoiceCounts.reduce(
    (acc, curr) => acc + curr._count.id,
    0,
  );
  const paidCount =
    invoiceCounts.find((c) => c.status === 'paid')?._count.id || 0;
  // Pending = outstanding-but-not-overdue; sum BOTH groups (a .find() misses one).
  const pendingStatuses: string[] = OUTSTANDING_INVOICE_STATUSES.filter(
    (s) => s !== 'overdue',
  );
  const pendingCount = invoiceCounts
    .filter((c) => pendingStatuses.includes(c.status || ''))
    .reduce((acc, c) => acc + c._count.id, 0);
  const overdueCount =
    invoiceCounts.find((c) => c.status === 'overdue')?._count.id || 0;
  const invoicedAmount = new Prisma.Decimal(
    totalInvoiced._sum.total_amount ?? 0,
  );
  const collectedAmount = new Prisma.Decimal(
    totalCollected._sum.amount_paid ?? 0,
  );
  // Decimal subtraction is required here: Number(0.30) - Number(0.20) yields
  // 0.09999999999999998, leaking a visibly wrong outstanding amount to the
  // dashboard even though both database aggregates are exact @db.Decimal sums.
  const pendingAmount = invoicedAmount.minus(collectedAmount);
  return {
    // The unit these sums are IN. Without it the bursar dashboard had to guess,
    // and it guessed KES for every school on the continent — labelling a
    // Nigerian tenant's naira totals "KSh".
    currency,
    totalInvoiced: invoicedAmount.toNumber(),
    totalCollected: collectedAmount.toNumber(),
    totalPending: pendingAmount.isPositive() ? pendingAmount.toNumber() : 0,
    totalInvoices,
    paidCount,
    pendingCount,
    overdueCount,
  };
}
