import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { round2 } from '../finance/finance-analytics.util';
import { analyticsInvoiceCurrencyScope } from './analytics-finance-scope.helper';
import {
  AnalyticsAccessContext,
  analyticsOrganizationWhere,
} from './analytics-access-scope.helper';

// Trend aggregators extracted from StatsDashboardService for Q-10.
// Both methods resolve the tenant via the dashboard service's
// getTenantId helper, then aggregate by day (attendance) or by month
// (financial) over the trailing window the caller specifies.

@Injectable()
export class StatsTrendsService {
  constructor(
    private prisma: PrismaService,
    private readonly dashboard: StatsDashboardService,
  ) {}

  async getAttendanceTrends(
    userId: string,
    days = 30,
    context?: AnalyticsAccessContext,
  ) {
    const tenantId =
      context?.tenantId ?? (await this.dashboard.getTenantId(userId));
    // attendance_records.date is @db.Date (date-only). Anchor the window start
    // at UTC midnight so the gte boundary doesn't drift a day for non-UTC
    // tenants when compared to the date-only column.
    const startDate = new Date();
    startDate.setUTCHours(0, 0, 0, 0);
    startDate.setUTCDate(startDate.getUTCDate() - days);
    const records = await this.prisma.attendance_records.findMany({
      where: {
        tenant_id: tenantId,
        date: { gte: startDate },
        ...(context
          ? {
              classes: analyticsOrganizationWhere(context.organizationScope),
            }
          : {}),
      },
      include: { attendance_entries: { select: { status: true } } },
      orderBy: { date: 'asc' },
      // prisma-scan-allow-unbounded: bounded by date >= startDate (trailing
      // `days` window). A take-cap silently drops the most recent days of a
      // multi-section school (rows = sections × days), corrupting the trend.
    });
    const trends = new Map<
      string,
      { present: number; absent: number; late: number; total: number }
    >();
    records.forEach((record) => {
      const dateStr = record.date.toISOString().split('T')[0];
      if (!trends.has(dateStr))
        trends.set(dateStr, { present: 0, absent: 0, late: 0, total: 0 });
      const entry = trends.get(dateStr)!;
      record.attendance_entries.forEach((e) => {
        if (e.status === 'present') entry.present++;
        else if (e.status === 'absent') entry.absent++;
        else if (e.status === 'late') entry.late++;
        entry.total++;
      });
    });
    return Array.from(trends.entries()).map(([date, stats]) => ({
      date,
      ...stats,
      rate:
        stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0,
    }));
  }

  async getFinancialTrends(
    userId: string,
    months = 12,
    context?: AnalyticsAccessContext,
  ) {
    const tenantId =
      context?.tenantId ?? (await this.dashboard.getTenantId(userId));
    // invoices.created_at is @db.Timestamptz; bucket by the tenant-local month
    // so a record near a month boundary isn't mis-attributed to the UTC month
    // for non-UTC tenants.
    const tz = await resolveTenantTimezone(this.prisma, tenantId);
    const { currency, currencyWhere } = await analyticsInvoiceCurrencyScope(
      this.prisma,
      tenantId,
    );
    const monthFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
    });
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);
    const invoices = await this.prisma.invoices.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        created_at: { gte: startDate },
        // Canonical spelling is 'cancelled' (double-l); the legacy single-l
        // 'canceled' can never match a persisted row (CHECK constraint +
        // status-normalization backfill), so the exclusion silently no-op'd
        // and cancelled invoices inflated invoiced/collected/outstanding.
        status: { not: 'cancelled' },
        ...(context
          ? analyticsOrganizationWhere(context.organizationScope)
          : {}),
        ...currencyWhere,
      },
      select: { created_at: true, total_amount: true, amount_paid: true },
      // prisma-scan-allow-unbounded: bounded by the created_at >= startDate month
      // window. A 100-row cap over hundreds of in-window invoices returns an
      // arbitrary subset → non-deterministic, understated monthly totals; the
      // date window is the correct bound (select is 3 small columns).
    });
    const trends = new Map<
      string,
      { invoiced: number; collected: number; outstanding: number }
    >();
    invoices.forEach((inv) => {
      const monthStr = monthFmt.format(inv.created_at).slice(0, 7);
      if (!trends.has(monthStr))
        trends.set(monthStr, { invoiced: 0, collected: 0, outstanding: 0 });
      const entry = trends.get(monthStr)!;
      entry.invoiced += Number(inv.total_amount);
      entry.collected += Number(inv.amount_paid);
      entry.outstanding += Number(inv.total_amount) - Number(inv.amount_paid);
    });
    // Decimal(15,2) columns coerced to Number then float-accumulated — round
    // the final money values so 16.66*3 returns 49.98, not 49.980000000000004.
    return Array.from(trends.entries())
      .map(([month, stats]) => ({
        month,
        currency,
        invoiced: round2(stats.invoiced),
        collected: round2(stats.collected),
        outstanding: round2(stats.outstanding),
      }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
}
