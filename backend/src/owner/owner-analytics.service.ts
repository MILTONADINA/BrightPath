import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from '../finance/invoice-status';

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
    const endDate = dateRange?.end ? new Date(dateRange.end) : new Date();

    // attendance_records.status is the record lifecycle (draft/submitted/approved);
    // the per-student present/absent/late status lives on attendance_entries.status.
    // Count entries scoped by the related record's attendance date so the owner
    // dashboard reflects the real present rate over the window.
    const [totalEntries, presentEntries] = await Promise.all([
      this.prisma.attendance_entries.count({
        where: {
          tenant_id: tenantId,
          attendance_records: {
            is: { date: { gte: startDate, lte: endDate } },
          },
        },
      }),
      this.prisma.attendance_entries.count({
        where: {
          tenant_id: tenantId,
          status: 'present',
          attendance_records: {
            is: { date: { gte: startDate, lte: endDate } },
          },
        },
      }),
    ]);

    const attendanceRate =
      totalEntries > 0 ? (presentEntries / totalEntries) * 100 : 0;

    const invoiceTotals = await this.prisma.invoices.aggregate({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        created_at: { gte: startDate, lte: endDate },
        // Real obligations only. Without this the aggregate counted `draft`
        // invoices (invoice-status.ts: "created, not yet issued to the payer" —
        // every invoice is BORN draft) and `cancelled` ones ("voided / written
        // off", which retain total_amount while amount_paid is reset to 0). Both
        // inflate the denominator, so collection_rate read far below reality and
        // CONTRADICTED the finance dashboard for the same tenant and window.
        // financial-payments.service.ts and analytics/stats-trends.service.ts
        // already filter for exactly this reason; owner did not.
        status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
      },
      _sum: { total_amount: true, amount_paid: true },
    });

    const totalRevenue = Number(invoiceTotals._sum.amount_paid ?? 0);
    const totalInvoiced = Number(invoiceTotals._sum.total_amount ?? 0);
    const collectionRate =
      totalInvoiced > 0 ? (totalRevenue / totalInvoiced) * 100 : 0;

    return {
      attendance_rate: Math.round(attendanceRate),
      collection_rate: Math.round(collectionRate),
      total_revenue: totalRevenue,
      total_invoiced: totalInvoiced,
    };
  }

  async getSchoolComparison(
    tenantId: string,
    _dateRange?: { start: string; end: string },
  ) {
    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, organization_id: true },
      take: 100,
    });

    const [studentCounts, staffCounts] = await Promise.all([
      this.prisma.students.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId, deleted_at: null },
        _count: { id: true },
      }),
      this.prisma.staff.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId, deleted_at: null },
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
