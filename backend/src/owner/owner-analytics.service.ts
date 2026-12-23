import { Injectable } from '@nestjs/common';
import {
  correctedMarkShifts,
  effectiveCount,
} from '../attendance/attendance-effective-mark.helper';
import { endOfDayExclusive } from '../common/date-query.helper';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { sameCurrencyWhere } from '../finance/reconciliation-currency';
import {
  analyticsMoneyDecimal,
  exactCollectionRate,
} from '../analytics/analytics-finance-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { loadAllOwnerSchools } from './owner-complete-read.helper';
import { buildOwnerInvoiceWhere } from './owner-invoice-scope.helper';
import {
  ownerOrganizationWhere,
  resolveOwnerAnalyticsScope,
} from './owner-analytics-organization-scope.helper';

@Injectable()
export class OwnerAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAggregatedMetrics(
    tenantId: string,
    dateRange?: { start: string; end: string },
  ) {
    const startDate = dateRange?.start
      ? new Date(dateRange.start)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    // `attendance_records.date` is @db.Date — a calendar DAY stored at UTC
    // midnight — so `lte: endDate` correctly INCLUDES the end day there.
    const endDate = dateRange?.end ? new Date(dateRange.end) : new Date();
    // `invoices.created_at` is @db.Timestamptz — an INSTANT. `lte` the end
    // date's own midnight excluded everything recorded DURING that day, so a
    // report for start=end=today returned zero however much was invoiced.
    const endExclusive = dateRange?.end
      ? endOfDayExclusive(dateRange.end)
      : new Date();

    // attendance_records.status is the record lifecycle (draft/submitted/approved);
    // the per-student present/absent/late status lives on attendance_entries.status.
    // Count entries scoped by the related record's attendance date so the owner
    // dashboard reflects the real present rate over the window.
    const marked = {
      tenant_id: tenantId,
      attendance_records: { is: { date: { gte: startDate, lte: endDate } } },
    };
    const [totalEntries, storedPresent, shifts] = await Promise.all([
      this.prisma.attendance_entries.count({ where: marked }),
      this.prisma.attendance_entries.count({
        where: { ...marked, status: 'present' },
      }),
      correctedMarkShifts(this.prisma, tenantId, marked),
    ]);
    const presentEntries = effectiveCount(storedPresent, shifts, 'present');

    const attendanceRate =
      totalEntries > 0 ? (presentEntries / totalEntries) * 100 : 0;

    // Narrow the aggregate to ONE denomination and say which.
    //
    // A tenant's invoices can and do carry more than one currency
    // (invoices.currency is VARCHAR(3) DEFAULT 'KES'), and summing across them
    // produces a scalar in no currency at all — which the Owner Console then
    // printed under a hardcoded "$". Same narrowing invoice-stats.helper and
    // finance-analytics-scope.helper already apply.
    const currency = await resolveTenantCurrency(this.prisma, tenantId);
    const invoiceTotals = await this.prisma.invoices.aggregate({
      where: {
        ...buildOwnerInvoiceWhere(tenantId),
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
      _sum: { total_amount: true, amount_paid: true },
    });

    const totalRevenue = analyticsMoneyDecimal(invoiceTotals._sum.amount_paid);
    const totalInvoiced = analyticsMoneyDecimal(
      invoiceTotals._sum.total_amount,
    );
    const collectionRate = exactCollectionRate(totalRevenue, totalInvoiced);

    return {
      attendance_rate: Math.round(attendanceRate),
      collection_rate: collectionRate,
      total_revenue: totalRevenue.toFixed(2),
      total_invoiced: totalInvoiced.toFixed(2),
      // The unit the two totals above are actually in.
      currency,
    };
  }

  async getSchoolComparison(
    tenantId: string,
    _dateRange?: { start: string; end: string },
    actorUserId?: string,
  ) {
    const scope = await resolveOwnerAnalyticsScope(
      this.prisma,
      tenantId,
      actorUserId,
    );
    const organizationWhere = ownerOrganizationWhere(scope);
    const schools = await loadAllOwnerSchools(
      this.prisma,
      tenantId,
      undefined,
      undefined,
      scope.tenantWide ? undefined : scope.organizationIds,
    );

    const [studentCounts, staffCounts] = await Promise.all([
      this.prisma.students.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId, deleted_at: null, ...organizationWhere },
        _count: { id: true },
      }),
      this.prisma.staff.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId, deleted_at: null, ...organizationWhere },
        _count: { id: true },
      }),
    ]);

    const studentCountMap = new Map<string | null, number>(
      studentCounts.map((s) => [s.organization_id, s._count.id]),
    );
    const staffCountMap = new Map<string | null, number>(
      staffCounts.map((s) => [s.organization_id, s._count.id]),
    );

    // students/staff carry only organization_id (no school FK), so the counts
    // are org-wide. Emitting one row per school would repeat the same org total
    // on every school of a multi-school org, overstating the comparison — so
    // collapse to one row per organization (the first school represents it).
    const seenOrgs = new Set<string | null>();
    return schools
      .filter((school) => {
        if (seenOrgs.has(school.organization_id)) return false;
        seenOrgs.add(school.organization_id);
        return true;
      })
      .map((school) => ({
        school_id: school.id,
        school_name: school.name,
        student_count: studentCountMap.get(school.organization_id) ?? 0,
        staff_count: staffCountMap.get(school.organization_id) ?? 0,
        total_revenue: 0,
        collection_rate: 0,
        attendance_rate: 0,
        avg_gpa: 0,
        active_plan: null,
      }));
  }
}
