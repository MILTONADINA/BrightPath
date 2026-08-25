import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  decimal,
  exactSubtract,
  exactSum,
  pct,
} from './finance-analytics.util';
import { netCompletedPaymentsByMethodExact } from './net-payment-analytics.helper';
import { sameCurrencyWhere } from './reconciliation-currency';
import {
  AnalyticsScope,
  sameCurrencySql,
} from './finance-analytics-scope.helper';
import { PaymentAnalyticsQueryDto } from './dto/payment-analytics-query.dto';
import { invoiceCalendarDateRange } from './invoice-date-range.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  invoiceOrganizationSql,
  invoiceOrganizationWhere,
  paymentOrganizationSql,
} from './finance-organization-scope.helper';

export function dateWindow(range?: PaymentAnalyticsQueryDto) {
  return invoiceCalendarDateRange(range?.from, range?.to);
}

export interface PaymentAnalytics {
  /**
   * ISO-4217 unit every money field below is denominated in; null when the
   * caller has no tenant, because "0 KES" and "no school" are not the same
   * answer and the portal must not label the empty case.
   */
  currency: string | null;
  total_collected: string;
  total_pending: string;
  total_overdue: string;
  collection_rate: number; // justified: a percentage, not money
  avg_payment_time_days: number; // justified: days, not money
  payment_method_breakdown: Array<{
    method: string;
    amount: string;
    count: number;
  }>;
}

export const EMPTY_PAYMENT_ANALYTICS: PaymentAnalytics = {
  currency: null,
  total_collected: '0.00',
  total_pending: '0.00',
  total_overdue: '0.00',
  collection_rate: 0,
  avg_payment_time_days: 0,
  payment_method_breakdown: [],
};

/**
 * /finance/analytics/payments.
 *
 * Every aggregate here is narrowed to ONE currency (see
 * finance-analytics-scope.helper). Before that, the three invoice sums and the
 * settlement-timing average added a tenant's NGN rows to its legacy KES rows
 * and returned a unitless scalar, which PaymentAnalytics.tsx then printed with
 * the tenant's own symbol — a number that is not a quantity of the currency it
 * claims to be. The unit travels back with the payload so the label can never
 * drift from the rows that were actually summed.
 */
export async function computePaymentAnalytics(
  prisma: PrismaService,
  scope: AnalyticsScope,
  range?: PaymentAnalyticsQueryDto,
  actorScope?: ActorOrganizationScope,
): Promise<PaymentAnalytics> {
  const { tenantId, currency } = scope;
  const window = dateWindow(range);
  const base = {
    tenant_id: tenantId,
    deleted_at: null,
    ...sameCurrencyWhere(currency),
    ...invoiceOrganizationWhere(actorScope),
    // Invoice side of the window is issue_date: "invoices raised in this
    // period", which is what the dashboard's range picker means.
    ...(window ? { issue_date: window } : {}),
  };
  const [pending, overdue, methods, timing] = await Promise.all([
    prisma.invoices.aggregate({
      where: { ...base, status: { in: OUTSTANDING_INVOICE_STATUSES } },
      _sum: { total_amount: true, amount_paid: true },
    }),
    prisma.invoices.aggregate({
      where: { ...base, status: 'overdue' },
      _sum: { total_amount: true, amount_paid: true },
    }),
    netCompletedPaymentsByMethodExact(prisma, {
      tenantId,
      currency,
      actorScope,
      invoiceCohort: true,
      // This endpoint is an invoice-issue cohort. Totals, counts, methods,
      // obligations and timing therefore all describe the same invoices.
      invoiceIssueDateGte: window?.gte,
      invoiceIssueDateLte: window?.lte,
    }),
    prisma.$queryRaw<Array<{ days: unknown }>>(Prisma.sql`
      SELECT COALESCE(AVG(p.payment_date - i.issue_date), 0) AS days
      FROM payments p JOIN invoices i ON p.invoice_id = i.id
      WHERE p.tenant_id = ${tenantId}::uuid AND p.status = 'completed'
        AND p.deleted_at IS NULL AND i.deleted_at IS NULL
        ${sameCurrencySql('p', currency)}
        ${sameCurrencySql('i', currency)}
        ${paymentOrganizationSql(actorScope)}
        ${invoiceOrganizationSql(actorScope)}
        ${window?.gte ? Prisma.sql`AND i.issue_date >= ${window.gte}` : Prisma.empty}
        ${window?.lte ? Prisma.sql`AND i.issue_date <= ${window.lte}` : Prisma.empty}
    `),
  ]);
  const totalCollected = exactSum(methods.map((method) => method.amount));
  const totalPending = exactSubtract(
    pending._sum.total_amount,
    pending._sum.amount_paid,
  );
  const totalOverdue = exactSubtract(
    overdue._sum.total_amount,
    overdue._sum.amount_paid,
  );
  const invoiced = totalCollected.plus(totalPending);
  return {
    currency,
    total_collected: totalCollected.toFixed(2),
    total_pending: totalPending.toFixed(2),
    total_overdue: totalOverdue.toFixed(2),
    collection_rate: pct(totalCollected, invoiced),
    avg_payment_time_days: decimal(timing[0]?.days)
      .toDecimalPlaces(1)
      .toNumber(),
    payment_method_breakdown: methods.map((g) => ({
      method: g.method ?? '',
      amount: g.amount.toFixed(2),
      count: g.count,
    })),
  };
}
