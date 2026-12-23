import {
  effectiveRegister,
  REGISTER_CORRECTIONS,
  selectMarks,
} from '../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { StatsDashboardService } from './stats-dashboard.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from '../finance/exact-decimal.helper';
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
    const records = await requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
      this.prisma.attendance_records.findMany({
        where: {
          tenant_id: tenantId,
          date: { gte: startDate },
          ...(context
            ? {
                classes: analyticsOrganizationWhere(context.organizationScope),
              }
            : {}),
        },
        include: { attendance_entries: selectMarks(tenantId) },
        orderBy: { date: 'asc' },
        // prisma-scan-allow-unbounded: bounded by date >= startDate (trailing
        // `days` window). A take-cap silently drops the most recent days of a
        // multi-section school (rows = sections × days), corrupting the trend.
      }),
    );
    const trends = new Map<
      string,
      { present: number; absent: number; late: number; total: number }
    >();
    records.forEach((record) => {
      const dateStr = record.date.toISOString().split('T')[0];
      if (!trends.has(dateStr))
        trends.set(dateStr, { present: 0, absent: 0, late: 0, total: 0 });
      const entry = trends.get(dateStr)!;
      effectiveRegister(record).attendance_entries.forEach((e) => {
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
      { invoiced: bigint; collected: bigint; outstanding: bigint }
    >();
    invoices.forEach((inv) => {
      const total = minorUnitsFromMoney(inv.total_amount);
      const paid = minorUnitsFromMoney(inv.amount_paid);
      if (
        total === null ||
        paid === null ||
        total < 0n ||
        paid < 0n ||
        paid > total
      ) {
        throw new Error('Financial trend contains malformed invoice money');
      }
      const monthStr = monthFmt.format(inv.created_at).slice(0, 7);
      if (!trends.has(monthStr))
        trends.set(monthStr, {
          invoiced: 0n,
          collected: 0n,
          outstanding: 0n,
        });
      const entry = trends.get(monthStr)!;
      entry.invoiced += total;
      entry.collected += paid;
      entry.outstanding += total - paid;
    });
    return Array.from(trends.entries())
      .map(([month, stats]) => ({
        month,
        currency,
        invoiced: fixedMoneyFromMinorUnits(stats.invoiced),
        collected: fixedMoneyFromMinorUnits(stats.collected),
        outstanding: fixedMoneyFromMinorUnits(stats.outstanding),
      }))
      .sort((a, b) => a.month.localeCompare(b.month));
  }
}
