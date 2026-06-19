import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import {
  n,
  round2,
  pct,
  MonthRow,
  AvgRow,
  Breakdown,
} from './finance-analytics.util';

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

  /** Revenue by month (last 12) — MonthlyRevenueTrend[]. */
  async monthlyRevenue(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.$queryRaw<MonthRow[]>(Prisma.sql`
      SELECT to_char(date_trunc('month', issue_date), 'YYYY-MM') AS month,
             COALESCE(SUM(amount_paid), 0) AS revenue,
             COUNT(*)::int AS invoice_count,
             COUNT(*) FILTER (WHERE status = 'paid')::int AS paid_count
      FROM invoices
      WHERE tenant_id = ${t}::uuid AND deleted_at IS NULL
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
    const sum = (gte: Date, lt?: Date) =>
      this.prisma.payments.aggregate({
        where: {
          tenant_id: t,
          status: 'completed',
          deleted_at: null,
          payment_date: lt ? { gte, lt } : { gte },
        },
        _sum: { amount: true },
      });
    const [cur, prev] = await Promise.all([
      sum(curStart),
      sum(prevStart, curStart),
    ]);
    const current_mrr = n(cur._sum.amount);
    const previous_mrr = n(prev._sum.amount);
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

  /** Collection rate — collected / invoiced. */
  async collectionRate(userId: string) {
    const t = await this.tenant(userId);
    if (!t)
      return { collection_rate: 0, total_invoiced: 0, total_collected: 0 };
    const agg = await this.prisma.invoices.aggregate({
      where: { tenant_id: t, deleted_at: null },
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

  /** Payment distribution by method — PaymentMethodDistribution[]. */
  async paymentMethods(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    // Collected-money rollup: sum only settled rows (mirrors mrr /
    // paymentAnalytics / payments-aggregates.util) so pending/failed/refunded
    // initiations don't inflate each method's total.
    const groups = await this.prisma.payments.groupBy({
      by: ['payment_method'],
      where: { tenant_id: t, status: 'completed', deleted_at: null },
      _count: { _all: true },
      _sum: { amount: true },
    });
    const total = groups.reduce((s, g) => s + n(g._sum.amount), 0);
    return groups.map((g) => ({
      method: g.payment_method,
      count: g._count._all,
      total_amount: n(g._sum.amount),
      percentage: pct(n(g._sum.amount), total),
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
      this.prisma.payments.aggregate({
        where: { ...base, status: 'completed' },
        _sum: { amount: true },
      }),
      this.prisma.invoices.aggregate({
        where: { ...base, status: { in: OUTSTANDING_INVOICE_STATUSES } },
        _sum: { total_amount: true, amount_paid: true },
      }),
      this.prisma.invoices.aggregate({
        where: { ...base, status: 'overdue' },
        _sum: { total_amount: true, amount_paid: true },
      }),
      this.prisma.payments.groupBy({
        by: ['payment_method'],
        where: { ...base, status: 'completed' },
        _count: { _all: true },
        _sum: { amount: true },
      }),
      this.prisma.$queryRaw<Array<{ days: unknown }>>(Prisma.sql`
        SELECT COALESCE(AVG(p.payment_date - i.issue_date), 0) AS days
        FROM payments p JOIN invoices i ON p.invoice_id = i.id
        WHERE p.tenant_id = ${t}::uuid AND p.status = 'completed' AND p.deleted_at IS NULL AND i.deleted_at IS NULL
      `),
    ]);
    const total_collected = n(collected._sum.amount);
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
        method: g.payment_method,
        amount: n(g._sum.amount),
        count: g._count._all,
      })),
    };
  }
}
