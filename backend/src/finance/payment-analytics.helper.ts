import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { n, pct, Breakdown } from './finance-analytics.util';
import { netCompletedPaymentsByMethod } from './net-payment-analytics.helper';
import { sameCurrencyWhere } from './reconciliation-currency';
import {
  AnalyticsScope,
  sameCurrencySql,
} from './finance-analytics-scope.helper';
import { PaymentAnalyticsQueryDto } from './dto/payment-analytics-query.dto';

/**
 * `@db.Date` columns hold a UTC-midnight calendar day, so the window is built
 * in UTC and is inclusive at both ends — `lte` on the "to" day matches that
 * day's midnight, i.e. the whole day.
 */
function utcDay(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

export function dateWindow(range?: PaymentAnalyticsQueryDto) {
  if (!range?.from && !range?.to) return undefined;
  return {
    ...(range.from ? { gte: utcDay(range.from) } : {}),
    ...(range.to ? { lte: utcDay(range.to) } : {}),
  };
}

/** Read-only dashboard projection; Decimal sums are Number()-ed for display. */
export interface PaymentAnalytics {
  /**
   * ISO-4217 unit every money field below is denominated in; null when the
   * caller has no tenant, because "0 KES" and "no school" are not the same
   * answer and the portal must not label the empty case.
   */
  currency: string | null;
  total_collected: number; // justified: display-only, never persisted
  total_pending: number; // justified: display-only, never persisted
  total_overdue: number; // justified: display-only, never persisted
  collection_rate: number; // justified: a percentage, not money
  avg_payment_time_days: number; // justified: days, not money
  payment_method_breakdown: Breakdown;
}

export const EMPTY_PAYMENT_ANALYTICS: PaymentAnalytics = {
  currency: null,
  total_collected: 0,
  total_pending: 0,
  total_overdue: 0,
  collection_rate: 0,
  avg_payment_time_days: 0,
  payment_method_breakdown: [] as Breakdown,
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
): Promise<PaymentAnalytics> {
  const { tenantId, currency } = scope;
  const window = dateWindow(range);
  const base = {
    tenant_id: tenantId,
    deleted_at: null,
    ...sameCurrencyWhere(currency),
    // Invoice side of the window is issue_date: "invoices raised in this
    // period", which is what the dashboard's range picker means.
    ...(window ? { issue_date: window } : {}),
  };
  const [collected, pending, overdue, methods, timing] = await Promise.all([
    // Collected = Σ amount_paid (ledger); else a refund double-counts (R18).
    prisma.invoices.aggregate({
      where: { ...base, status: { not: 'cancelled' } },
      _sum: { amount_paid: true },
    }),
    prisma.invoices.aggregate({
      where: { ...base, status: { in: OUTSTANDING_INVOICE_STATUSES } },
      _sum: { total_amount: true, amount_paid: true },
    }),
    prisma.invoices.aggregate({
      where: { ...base, status: 'overdue' },
      _sum: { total_amount: true, amount_paid: true },
    }),
    netCompletedPaymentsByMethod(prisma, {
      tenantId,
      currency,
      // Payment side of the window is payment_date: when the cash settled.
      paymentDateGte: window?.gte,
      paymentDateLte: window?.lte,
    }),
    prisma.$queryRaw<Array<{ days: unknown }>>(Prisma.sql`
      SELECT COALESCE(AVG(p.payment_date - i.issue_date), 0) AS days
      FROM payments p JOIN invoices i ON p.invoice_id = i.id
      WHERE p.tenant_id = ${tenantId}::uuid AND p.status = 'completed'
        AND p.deleted_at IS NULL AND i.deleted_at IS NULL
        ${sameCurrencySql('p', currency)}
        ${window?.gte ? Prisma.sql`AND p.payment_date >= ${window.gte}` : Prisma.empty}
        ${window?.lte ? Prisma.sql`AND p.payment_date <= ${window.lte}` : Prisma.empty}
    `),
  ]);
  const total_collected = n(collected._sum.amount_paid);
  const total_pending =
    n(pending._sum.total_amount) - n(pending._sum.amount_paid);
  const total_overdue =
    n(overdue._sum.total_amount) - n(overdue._sum.amount_paid);
  const invoiced = total_collected + total_pending;
  return {
    currency,
    total_collected,
    total_pending,
    total_overdue,
    collection_rate: pct(total_collected, invoiced),
    avg_payment_time_days: Math.round(n(timing[0]?.days) * 10) / 10,
    payment_method_breakdown: methods.map((g) => ({
      method: g.method ?? '',
      amount: g.amount,
      count: g.count,
    })),
  };
}
