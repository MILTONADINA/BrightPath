import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  n,
  round2,
  pct,
  computeCollectionRate,
  MonthRow,
  AvgRow,
  Breakdown,
} from './finance-analytics.util';
import {
  netCompletedPaymentsByMethod,
  sumNetCompletedPayments,
} from './net-payment-analytics.helper';
import { NET_PAYMENT_AMOUNT_SQL } from './net-payment-amount-sql.helper';

/**
 * Finance dashboard analytics — aggregates over invoices/payments in the exact
 * shapes the portal subscription/finance dashboards consume. Tenant is resolved
 * from the caller, never trusted from the request.
 */
@Injectable()
export class FinanceAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Net collections by settlement month (last 12) — MonthlyRevenueTrend[]. */
  async monthlyRevenue(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.$queryRaw<MonthRow[]>(Prisma.sql`
      SELECT to_char(date_trunc('month', p.payment_date), 'YYYY-MM') AS month,
             COALESCE(SUM(${NET_PAYMENT_AMOUNT_SQL}), 0) AS revenue,
             COUNT(DISTINCT p.invoice_id)::int AS invoice_count,
             COUNT(*)::int AS paid_count
      FROM payments p
      WHERE p.tenant_id = ${t}::uuid
        AND p.status = 'completed'
        AND p.deleted_at IS NULL
      GROUP BY 1 ORDER BY 1 DESC LIMIT 12
    `);
    return rows
      .map((r) => ({
        month: r.month,
        revenue: n(r.revenue),
        invoice_count: r.invoice_count,
        paid_count: r.paid_count,
      }))
      .reverse();
  }

  /** Monthly recurring revenue — current vs previous month collected. */
  async mrr(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return { current_mrr: 0, previous_mrr: 0, growth_percentage: 0 };
    const now = new Date();
    const curStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const [cur, prev] = await Promise.all([
      sumNetCompletedPayments(this.prisma, {
        tenantId: t,
        paymentDateGte: curStart,
      }),
      sumNetCompletedPayments(this.prisma, {
        tenantId: t,
        paymentDateGte: prevStart,
        paymentDateLt: curStart,
      }),
    ]);
    const current_mrr = cur;
    const previous_mrr = prev;
    return {
      current_mrr,
      previous_mrr,
      growth_percentage: pct(current_mrr - previous_mrr, previous_mrr),
    };
  }

  /** Average + median invoice amount. */
  async avgInvoice(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return { average_amount: 0, median_amount: 0, total_invoices: 0 };
    const rows = await this.prisma.$queryRaw<AvgRow[]>(Prisma.sql`
      SELECT COALESCE(AVG(total_amount), 0) AS average_amount,
             COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_amount), 0) AS median_amount,
             COUNT(*)::int AS total_invoices
      FROM invoices
      WHERE tenant_id = ${t}::uuid AND deleted_at IS NULL
    `);
    const r = rows[0];
    return {
      average_amount: round2(n(r?.average_amount)),
      median_amount: round2(n(r?.median_amount)),
      total_invoices: r?.total_invoices ?? 0,
    };
  }

  /** Collection rate — collected / invoiced over real invoices only. */
  async collectionRate(userId: string) {
    const t = await this.tenant(userId);
    if (!t)
      return { collection_rate: 0, total_invoiced: 0, total_collected: 0 };
    return computeCollectionRate(this.prisma, t);
  }

  /** Payment distribution by method — PaymentMethodDistribution[]. */
  async paymentMethods(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    // Method rollup: only settled rows (mirrors mrr) so pending/failed don't inflate.
    const groups = await netCompletedPaymentsByMethod(this.prisma, {
      tenantId: t,
    });
    const total = groups.reduce((sum, group) => sum + group.amount, 0);
    return groups.map((g) => ({
      method: g.method,
      count: g.count,
      total_amount: g.amount,
      percentage: pct(g.amount, total),
    }));
  }

  /** Payment analytics summary — PaymentAnalytics. */
  async paymentAnalytics(userId: string) {
    const t = await this.tenant(userId);
    const empty = {
      total_collected: 0,
      total_pending: 0,
      total_overdue: 0,
      collection_rate: 0,
      avg_payment_time_days: 0,
      payment_method_breakdown: [] as Breakdown,
    };
    if (!t) return empty;
    const base = { tenant_id: t, deleted_at: null };
    const [collected, pending, overdue, methods, timing] = await Promise.all([
      // Collected = Σ amount_paid (ledger); else a refund double-counts (R18).
      this.prisma.invoices.aggregate({
        where: { ...base, status: { not: 'cancelled' } },
        _sum: { amount_paid: true },
      }),
      this.prisma.invoices.aggregate({
        where: { ...base, status: { in: OUTSTANDING_INVOICE_STATUSES } },
        _sum: { total_amount: true, amount_paid: true },
      }),
      this.prisma.invoices.aggregate({
        where: { ...base, status: 'overdue' },
        _sum: { total_amount: true, amount_paid: true },
      }),
      netCompletedPaymentsByMethod(this.prisma, {
        tenantId: t,
      }),
      this.prisma.$queryRaw<Array<{ days: unknown }>>(Prisma.sql`
        SELECT COALESCE(AVG(p.payment_date - i.issue_date), 0) AS days
        FROM payments p JOIN invoices i ON p.invoice_id = i.id
        WHERE p.tenant_id = ${t}::uuid AND p.status = 'completed' AND p.deleted_at IS NULL AND i.deleted_at IS NULL
      `),
    ]);
    const total_collected = n(collected._sum.amount_paid);
    const total_pending =
      n(pending._sum.total_amount) - n(pending._sum.amount_paid);
    const total_overdue =
      n(overdue._sum.total_amount) - n(overdue._sum.amount_paid);
    const invoiced = total_collected + total_pending;
    return {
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
}
