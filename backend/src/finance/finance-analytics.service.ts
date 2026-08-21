import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  n,
  round2,
  pct,
  computeCollectionRate,
  MonthRow,
  AvgRow,
} from './finance-analytics.util';
import {
  netCompletedPaymentsByMethod,
  sumNetCompletedPayments,
} from './net-payment-analytics.helper';
import { NET_PAYMENT_AMOUNT_SQL } from './net-payment-amount-sql.helper';
import {
  analyticsScope,
  sameCurrencySql,
} from './finance-analytics-scope.helper';
import {
  computePaymentAnalytics,
  EMPTY_PAYMENT_ANALYTICS,
} from './payment-analytics.helper';
import { PaymentAnalyticsQueryDto } from './dto/payment-analytics-query.dto';
import { tenantLocalMonthBounds } from '../common/tenant-timezone.util';

/**
 * Finance dashboard analytics — aggregates over invoices/payments in the exact
 * shapes the portal subscription/finance dashboards consume. Tenant is resolved
 * from the caller, never trusted from the request, and every aggregate is
 * narrowed to ONE currency (see finance-analytics-scope.helper): these rows are
 * per-tenant AND per-denomination, so a sum over both is a number in no unit.
 * The unit travels back on each payload so the portal labels what was summed.
 */
@Injectable()
export class FinanceAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private scope(userId: string) {
    return analyticsScope(this.prisma, userId);
  }

  /** Net collections by settlement month (last 12) — MonthlyRevenueTrend[]. */
  async monthlyRevenue(userId: string) {
    const s = await this.scope(userId);
    if (!s) return [];
    const rows = await this.prisma.$queryRaw<MonthRow[]>(Prisma.sql`
      SELECT to_char(date_trunc('month', p.payment_date), 'YYYY-MM') AS month,
             COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS revenue,
             COUNT(DISTINCT p.invoice_id)::int AS invoice_count,
             COUNT(*)::int AS paid_count
      FROM payments p
      WHERE p.tenant_id = ${s.tenantId}::uuid
        AND p.status = 'completed'
        AND p.deleted_at IS NULL
        ${sameCurrencySql('p', s.currency)}
      GROUP BY 1 ORDER BY 1 DESC LIMIT 12
    `);
    return rows
      .map((r) => ({
        month: r.month,
        currency: s.currency,
        revenue: n(r.revenue),
        invoice_count: r.invoice_count,
        paid_count: r.paid_count,
      }))
      .reverse();
  }

  /** Monthly recurring revenue — current vs previous month collected. */
  async mrr(userId: string) {
    const s = await this.scope(userId);
    if (!s)
      return {
        currency: null,
        current_mrr: 0,
        previous_mrr: 0,
        growth_percentage: 0,
      };
    // R120-27 / INV-TIME-001. Two defects lived in `new Date(now.getFullYear(),
    // now.getMonth(), 1)`:
    //  (a) that is the SERVER's month start (UTC on Vercel), while every
    //      payment write stamps payments.payment_date — a @db.Date — with the
    //      TENANT-local calendar date (payments-write.service.ts:156 and the
    //      six gateway/bank helpers). The two disagreed by the tenant's UTC
    //      offset, so from 21:00 EAT on the 31st the "Collected this month"
    //      tile read ~0 for three hours while previous_mrr still showed the
    //      month that had just ended, and symmetrically for the first three
    //      hours of the new month.
    //  (b) the current-month call passed NO upper bound while the
    //      previous-month call — in the same expression — did, so a payment
    //      keyed to a mistyped future year (accepted by @IsDateString) was
    //      counted in current_mrr every month until that date arrived, and
    //      never in previous_mrr, skewing growth_percentage too.
    // Tenant-local month bounds at UTC midnight match the @db.Date column on
    // both sides, and the window is now half-open on BOTH calls.
    const { monthStart, nextMonthStart, prevMonthStart } =
      await tenantLocalMonthBounds(this.prisma, s.tenantId);
    const [current_mrr, previous_mrr] = await Promise.all([
      sumNetCompletedPayments(this.prisma, {
        tenantId: s.tenantId,
        currency: s.currency,
        paymentDateGte: monthStart,
        paymentDateLt: nextMonthStart,
      }),
      sumNetCompletedPayments(this.prisma, {
        tenantId: s.tenantId,
        currency: s.currency,
        paymentDateGte: prevMonthStart,
        paymentDateLt: monthStart,
      }),
    ]);
    return {
      currency: s.currency,
      current_mrr,
      previous_mrr,
      growth_percentage: pct(current_mrr - previous_mrr, previous_mrr),
    };
  }

  /** Average + median invoice amount. */
  async avgInvoice(userId: string) {
    const s = await this.scope(userId);
    if (!s)
      return {
        currency: null,
        average_amount: 0,
        median_amount: 0,
        total_invoices: 0,
      };
    const rows = await this.prisma.$queryRaw<AvgRow[]>(Prisma.sql`
      SELECT COALESCE(AVG(total_amount), 0) AS average_amount,
             COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_amount), 0) AS median_amount,
             COUNT(*)::int AS total_invoices
      FROM invoices i
      WHERE i.tenant_id = ${s.tenantId}::uuid AND i.deleted_at IS NULL
        ${sameCurrencySql('i', s.currency)}
    `);
    const r = rows[0];
    return {
      currency: s.currency,
      average_amount: round2(n(r?.average_amount)),
      median_amount: round2(n(r?.median_amount)),
      total_invoices: r?.total_invoices ?? 0,
    };
  }

  /** Collection rate — collected / invoiced over real invoices only. */
  async collectionRate(userId: string) {
    const s = await this.scope(userId);
    if (!s)
      return {
        currency: null,
        collection_rate: 0,
        total_invoiced: 0,
        total_collected: 0,
      };
    return {
      currency: s.currency,
      ...(await computeCollectionRate(this.prisma, s.tenantId, s.currency)),
    };
  }

  /** Payment distribution by method — PaymentMethodDistribution[]. */
  async paymentMethods(userId: string) {
    const s = await this.scope(userId);
    if (!s) return [];
    // Method rollup: only settled rows (mirrors mrr) so pending/failed don't inflate.
    const groups = await netCompletedPaymentsByMethod(this.prisma, {
      tenantId: s.tenantId,
      currency: s.currency,
    });
    const total = groups.reduce((sum, group) => sum + group.amount, 0);
    return groups.map((g) => ({
      method: g.method,
      currency: s.currency,
      count: g.count,
      total_amount: g.amount,
      percentage: pct(g.amount, total),
    }));
  }

  /** Payment analytics summary — PaymentAnalytics, optionally windowed. */
  async paymentAnalytics(userId: string, range?: PaymentAnalyticsQueryDto) {
    const s = await this.scope(userId);
    if (!s) return EMPTY_PAYMENT_ANALYTICS;
    return computePaymentAnalytics(this.prisma, s, range);
  }
}
