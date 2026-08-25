/** Shared exact-decimal arithmetic + raw-row types for finance analytics. */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { sameCurrencyWhere } from './reconciliation-currency';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import { decimalFromUnknown } from './exact-decimal.helper';

/** Convert only at an API display boundary; all calculations stay Decimal. */
export const decimal = (value: unknown): Prisma.Decimal =>
  decimalFromUnknown(value);

export const n = (value: unknown): number => decimal(value).toNumber();
export const round2 = (value: unknown): number =>
  decimal(value).toDecimalPlaces(2).toNumber();
export const exactSum = (values: readonly unknown[]): Prisma.Decimal =>
  values.reduce<Prisma.Decimal>(
    (sum, value) => sum.plus(decimal(value)),
    decimal(0),
  );
export const exactSubtract = (left: unknown, right: unknown): Prisma.Decimal =>
  decimal(left).minus(decimal(right));
export const pct = (numerator: unknown, denominator: unknown): number => {
  const den = decimal(denominator);
  return den.isZero()
    ? 0
    : decimal(numerator)
        .dividedBy(den)
        .times(100)
        .toDecimalPlaces(2)
        .toNumber();
};

/**
 * Collection rate — collected / invoiced over REAL invoices only.
 *
 * The denominator counts only [...OUTSTANDING_INVOICE_STATUSES, 'paid'] =
 * pending/partial/overdue/paid. Excluding draft/cancelled/refunded (which keep
 * total_amount>0 with amount_paid=0) stops them inflating total_invoiced and
 * UNDERSTATING the rate — mirrors invoice-stats.helper.computeInvoiceStats and
 * the sibling paymentAnalytics so every collection view agrees.
 *
 * `currency` narrows the aggregate to one denomination: a tenant that switched
 * units holds legacy KES/NULL rows alongside new ones, and a ratio taken over
 * both is collected-in-mixed-units over invoiced-in-mixed-units — a number with
 * no meaning, presented as a percentage of debt recovered.
 */
export async function computeCollectionRate(
  prisma: PrismaService,
  tenantId: string,
  currency: string,
  actorScope?: ActorOrganizationScope,
) {
  const agg = await prisma.invoices.aggregate({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
      ...invoiceOrganizationWhere(actorScope),
      ...sameCurrencyWhere(currency),
    },
    _sum: { total_amount: true, amount_paid: true },
  });
  const totalInvoiced = decimal(agg._sum.total_amount);
  const totalCollected = decimal(agg._sum.amount_paid);
  return {
    collection_rate: pct(totalCollected, totalInvoiced),
    total_invoiced: totalInvoiced.toNumber(),
    total_collected: totalCollected.toNumber(),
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
