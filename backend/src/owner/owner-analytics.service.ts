import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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

    const attendanceRecords = await this.prisma.attendance_records.findMany({
      where: { tenant_id: tenantId, date: { gte: startDate, lte: endDate } },
      select: { status: true },
      take: 100,
    });

    const totalRecords = attendanceRecords.length;
    const presentRecords = attendanceRecords.filter(
      (r) => r.status === 'present',
    ).length;
    const attendanceRate =
      totalRecords > 0 ? (presentRecords / totalRecords) * 100 : 0;

    const invoices = await this.prisma.invoices.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        created_at: { gte: startDate, lte: endDate },
      },
      select: { total_amount: true, amount_paid: true },
      take: 100,
    });

    const totalRevenue = invoices.reduce(
      (sum, inv) => sum + Number(inv.amount_paid || 0),
      0,
    );
    const totalInvoiced = invoices.reduce(
      (sum, inv) => sum + Number(inv.total_amount || 0),
      0,
    );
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

    return schools.map((school) => ({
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
