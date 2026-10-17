import { Injectable } from '@nestjs/common';
import { endOfDayExclusive } from '../common/date-query.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { sameCurrencySql } from '../finance/finance-analytics-scope.helper';
import { sameCurrencyWhere } from '../finance/reconciliation-currency';
import {
  analyticsMoneyDecimal,
  exactCollectionRate,
} from '../analytics/analytics-finance-scope.helper';
import { utcMonthKey, utcMonthStart } from './month-bucket.helper';
import { buildOwnerInvoiceWhere } from './owner-invoice-scope.helper';
import {
  ownerOrganizationSql,
  ownerOrganizationWhere,
  resolveOwnerAnalyticsScope,
} from './owner-analytics-organization-scope.helper';

interface MonthBucketRow {
  month: string;
  value: number | bigint | Prisma.Decimal | null;
}

// Cross-school aggregated report extracted from OwnerDashboardService
// for Q-10. Self-contained: pulls totals + trailing-6-month enrollment
// and revenue trends from the live tables and returns a single
// dashboard payload. Default date range is the last 180 days unless
// the caller supplies one.

@Injectable()
export class OwnerAggregatedReportService {
  constructor(private readonly prisma: PrismaService) {}

  async getAggregatedReport(
    tenantId: string,
    dateRange?: { start: string; end: string },
    actorUserId?: string,
  ) {
    const scope = await resolveOwnerAnalyticsScope(
      this.prisma,
      tenantId,
      actorUserId,
    );
    const organizationWhere = ownerOrganizationWhere(scope);
    const organizationSql = ownerOrganizationSql(scope);
    const startDate = dateRange?.start
      ? new Date(dateRange.start)
      : new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    // EXCLUSIVE next-midnight, not `lte` the end date's own midnight: the
    // latter excluded everything recorded DURING the end date, so a report for
    // start=end=today returned zero however much was invoiced.
    const endExclusive = dateRange?.end
      ? endOfDayExclusive(dateRange.end)
      : new Date();

    const [totalStudents, totalStaff, totalSchools] = await Promise.all([
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          ...organizationWhere,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null, ...organizationWhere },
      }),
      this.prisma.schools.count({
        where: { tenant_id: tenantId, ...organizationWhere },
      }),
    ]);

    // R9-12-sib: the prior code summed invoices.findMany({take:500}) in JS, which
    // SILENTLY TRUNCATED revenue/invoiced totals past the 500th invoice (a
    // mid-size tenant easily exceeds that over a 180-day window) and counted
    // soft-deleted invoices. Replace with an unbounded, tenant+date-scoped
    // aggregate that excludes soft-deleted rows. amount_paid/total_amount are
    // invoice-level settled fields (balance is maintained as total - paid), while
    // the shared obligation scope keeps non-collectible lifecycle rows out.
    //
    // INV-MONEY-003: `invoices.currency` is per ROW. Summing across
    // denominations produced a scalar in NO currency at all (KES 300,000 +
    // USD 10,000 published as 310,000) which the payload then stated with no
    // unit, so no client could render it correctly. Narrow the aggregate to
    // ONE denomination — the tenant's — and say which in the response, exactly
    // as the sibling owner-analytics.service.ts already does. A NULL column is
    // the schema default (KES), not USD; sameCurrencyWhere encodes that.
    const currency = await resolveTenantCurrency(this.prisma, tenantId);
    const totalsAgg = await this.prisma.invoices.aggregate({
      where: {
        ...buildOwnerInvoiceWhere(tenantId),
        ...organizationWhere,
        ...sameCurrencyWhere(currency),
        created_at: { gte: startDate, lt: endExclusive },
        // Real obligations only. Without this the aggregate counted `draft`
        // invoices (invoice-status.ts: "created, not yet issued to the payer" —
        // every invoice is BORN draft) and `cancelled` ones ("voided / written
        // off", which retain total_amount while amount_paid is reset to 0). Both
        // inflate the denominator, so collection_rate read far below reality and
        // CONTRADICTED the finance dashboard for the same tenant and window.
        // financial-payments.service.ts and analytics/stats-trends.service.ts
        // already filter for exactly this reason; owner did not.
      },
      _sum: { amount_paid: true, total_amount: true },
    });
    const totalRevenue = analyticsMoneyDecimal(totalsAgg._sum.amount_paid);
    const totalInvoiced = analyticsMoneyDecimal(totalsAgg._sum.total_amount);

    // UTC, not local: the SQL below buckets with date_trunc in the database's
    // timezone (UTC), so a local-midnight boundary selects the wrong window at
    // any non-UTC offset. See month-bucket.helper.ts.
    const now = new Date();
    const sixMonthsAgo = utcMonthStart(now, 5);

    // R9-12-sib: the trailing-6-month enrollment/revenue trends were also
    // findMany({take:500}) + JS bucketing — the take:500 dropped activity beyond
    // the 500th row, skewing the trend. Bucket server-side with date_trunc
    // (unbounded, tenant-scoped, soft-deletes excluded) mirroring
    // finance-analytics.service monthlyRevenue.
    const [enrollmentRows, revenueRows] = await Promise.all([
      this.prisma.$queryRaw<MonthBucketRow[]>(Prisma.sql`
        SELECT to_char(date_trunc('month', enrollment_date), 'YYYY-MM') AS month,
               COUNT(*)::int AS value
        FROM students
        WHERE tenant_id = ${tenantId}::uuid
          ${organizationSql}
          AND deleted_at IS NULL
          AND enrollment_date >= ${sixMonthsAgo}
        GROUP BY 1
      `),
      this.prisma.$queryRaw<MonthBucketRow[]>(Prisma.sql`
        SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month,
               COALESCE(SUM(amount_paid), 0) AS value
        FROM invoices
        WHERE tenant_id = ${tenantId}::uuid
          ${organizationSql}
          AND deleted_at IS NULL
          ${sameCurrencySql('invoices', currency)}
          AND created_at >= ${sixMonthsAgo}
        GROUP BY 1
      `),
    ]);

    const enrollmentsByMonth = new Map<string, number>();
    for (const r of enrollmentRows) {
      if (r.month) enrollmentsByMonth.set(r.month, Number(r.value ?? 0));
    }
    const revenueByMonth = new Map<string, Prisma.Decimal>();
    for (const r of revenueRows) {
      if (r.month) revenueByMonth.set(r.month, analyticsMoneyDecimal(r.value));
    }

    const enrollmentTrend: { month: string; count: number }[] = [];
    const revenueTrend: { month: string; amount: string }[] = [];
    for (let i = 5; i >= 0; i--) {
      const monthKey = utcMonthKey(now, i);
      enrollmentTrend.push({
        month: monthKey,
        count: enrollmentsByMonth.get(monthKey) ?? 0,
      });
      revenueTrend.push({
        // Portal AggregatedReportData.revenue_trend keys on `amount`, not `revenue`.
        month: monthKey,
        amount: (revenueByMonth.get(monthKey) ?? new Prisma.Decimal(0)).toFixed(
          2,
        ),
      });
    }

    // Flat shape matching the portal AggregatedReportData contract (the old
    // nested {totals,...} left the whole page unable to read any field).
    // attendance/gpa are not computed at this aggregate level → 0 (not faked).
    return {
      total_schools: totalSchools,
      total_students: totalStudents,
      total_staff: totalStaff,
      total_revenue: totalRevenue.toFixed(2),
      // The denomination `total_revenue` / `revenue_trend[].amount` are in.
      // Without it the figures are unrenderable (INV-MONEY-003).
      currency,
      avg_collection_rate: exactCollectionRate(totalRevenue, totalInvoiced),
      avg_attendance_rate: 0,
      avg_gpa: 0,
      enrollment_trend: enrollmentTrend,
      revenue_trend: revenueTrend,
    };
  }
}
