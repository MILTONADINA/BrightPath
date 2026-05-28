import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
  ) {
    const startDate = dateRange?.start
      ? new Date(dateRange.start)
      : new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    const endDate = dateRange?.end ? new Date(dateRange.end) : new Date();

    const [totalStudents, totalStaff, totalSchools] = await Promise.all([
      this.prisma.students.count({
        where: { tenant_id: tenantId, current_status: 'active' },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
      this.prisma.schools.count({ where: { tenant_id: tenantId } }),
    ]);

    const invoices = await this.prisma.invoices.findMany({
      where: {
        tenant_id: tenantId,
        created_at: { gte: startDate, lte: endDate },
      },
      select: { total_amount: true, amount_paid: true },
      take: 500,
    });
    const totalRevenue = invoices.reduce(
      (sum, inv) => sum + Number(inv.amount_paid || 0),
      0,
    );
    const totalInvoiced = invoices.reduce(
      (sum, inv) => sum + Number(inv.total_amount || 0),
      0,
    );

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5, 1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const [recentStudents, recentInvoices] = await Promise.all([
      this.prisma.students.findMany({
        where: { tenant_id: tenantId, enrollment_date: { gte: sixMonthsAgo } },
        select: { enrollment_date: true },
        take: 500,
      }),
      this.prisma.invoices.findMany({
        where: { tenant_id: tenantId, created_at: { gte: sixMonthsAgo } },
        select: { amount_paid: true, created_at: true },
        take: 500,
      }),
    ]);

    const enrollmentsByMonth = new Map<string, number>();
    for (const s of recentStudents) {
      if (s.enrollment_date) {
        const month = new Date(s.enrollment_date).toISOString().slice(0, 7);
        enrollmentsByMonth.set(month, (enrollmentsByMonth.get(month) ?? 0) + 1);
      }
    }
    const revenueByMonth = new Map<string, number>();
    for (const inv of recentInvoices) {
      if (inv.created_at) {
        const month = new Date(inv.created_at).toISOString().slice(0, 7);
        revenueByMonth.set(
          month,
          (revenueByMonth.get(month) ?? 0) + Number(inv.amount_paid || 0),
        );
      }
    }

    const enrollmentTrend: { month: string; count: number }[] = [];
    const revenueTrend: { month: string; revenue: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const monthStart = new Date();
      monthStart.setMonth(monthStart.getMonth() - i, 1);
      monthStart.setHours(0, 0, 0, 0);
      const monthKey = monthStart.toISOString().slice(0, 7);
      enrollmentTrend.push({
        month: monthKey,
        count: enrollmentsByMonth.get(monthKey) ?? 0,
      });
      revenueTrend.push({
        month: monthKey,
        revenue: revenueByMonth.get(monthKey) ?? 0,
      });
    }

    return {
      totals: {
        students: totalStudents,
        staff: totalStaff,
        schools: totalSchools,
        revenue: totalRevenue,
        invoiced: totalInvoiced,
      },
      enrollment_trend: enrollmentTrend,
      revenue_trend: revenueTrend,
    };
  }
}
