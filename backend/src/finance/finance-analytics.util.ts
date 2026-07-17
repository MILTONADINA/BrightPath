/** Shared numeric coercion/rounding helpers + raw-row types for finance analytics. */
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';

export const n = (v: unknown): number => Number(v ?? 0);
export const round2 = (v: number): number => Math.round(v * 100) / 100;
export const pct = (num: number, den: number): number =>
  den ? Math.round((num / den) * 10000) / 100 : 0;

/**
 * Collection rate — collected / invoiced over REAL invoices only.
 *
 * The denominator counts only [...OUTSTANDING_INVOICE_STATUSES, 'paid'] =
 * pending/partial/overdue/paid. Excluding draft/cancelled/refunded (which keep
 * total_amount>0 with amount_paid=0) stops them inflating total_invoiced and
 * UNDERSTATING the rate — mirrors invoice-stats.helper.computeInvoiceStats and
 * the sibling paymentAnalytics so every collection view agrees.
 */
export async function computeCollectionRate(
  prisma: PrismaService,
  tenantId: string,
) {
  const agg = await prisma.invoices.aggregate({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
    },
    _sum: { total_amount: true, amount_paid: true },
  });
  const total_invoiced = n(agg._sum.total_amount);
  const total_collected = n(agg._sum.amount_paid);
  return {
    collection_rate: pct(total_collected, total_invoiced),
    total_invoiced,
    total_collected,
  };
}

export type MonthRow = {
  month: string;
  revenue: unknown;
  invoice_count: number;
  paid_count: number;
};
export type AvgRow = {
  average_amount: unknown;
  median_amount: unknown;
  total_invoices: number;
};
export type Breakdown = Array<{
  method: string;
  amount: number; // justified: aggregated analytics output (already summed Decimal -> number for charting); not a stored monetary field
  count: number;
}>;
