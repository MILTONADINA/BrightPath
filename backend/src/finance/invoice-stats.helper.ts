import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';

export interface InvoiceStats {
  totalInvoiced: number;
  totalCollected: number;
  totalPending: number;
  totalInvoices: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
}

/** Zero-valued stats for the no-tenant / empty case. */
export function emptyInvoiceStats(): InvoiceStats {
  return {
    totalInvoiced: 0,
    totalCollected: 0,
    totalPending: 0,
    totalInvoices: 0,
    paidCount: 0,
    pendingCount: 0,
    overdueCount: 0,
  };
}

/**
 * Tenant-scoped invoice summary for the finance dashboard.
 *
 * The Σ/Count aggregate EXCLUDES non-owing statuses (cancelled / refunded /
 * draft): a written-off or not-yet-issued invoice keeps total_amount intact
 * with amount_paid 0, so counting it would inflate totalInvoiced + totalPending
 * and contradict every sibling balance view (finance-students.getStatement,
 * invoices-analytics.getReportByTerm / getSummaryStats). Real invoices =
 * [...OUTSTANDING_INVOICE_STATUSES, 'paid'] = pending/partial/overdue/paid.
 */
export async function computeInvoiceStats(
  prisma: PrismaService,
  tenantId: string,
): Promise<InvoiceStats> {
  const realInvoiceWhere = {
    tenant_id: tenantId,
    deleted_at: null,
    status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
  };

  const aggregations = await prisma.invoices.aggregate({
    where: realInvoiceWhere,
    _sum: { total_amount: true, amount_paid: true },
    _count: { id: true },
  });

  const paidCount = await prisma.invoices.count({
    where: { tenant_id: tenantId, deleted_at: null, status: 'paid' },
  });

  const pendingCount = await prisma.invoices.count({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      status: { in: ['pending', 'draft'] },
    },
  });

  const overdueCount = await prisma.invoices.count({
    where: { tenant_id: tenantId, deleted_at: null, status: 'overdue' },
  });

  const totalInvoiced = Number(aggregations._sum.total_amount) || 0;
  const totalCollected = Number(aggregations._sum.amount_paid) || 0;

  return {
    totalInvoiced,
    totalCollected,
    totalPending: totalInvoiced - totalCollected,
    totalInvoices: aggregations._count.id || 0,
    paidCount,
    pendingCount,
    overdueCount,
  };
}
