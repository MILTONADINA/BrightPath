import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OwnerDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboardSchools(tenantId: string, search?: string) {
    const schools = await this.prisma.schools.findMany({
      where: {
        tenant_id: tenantId,
        ...(search
          ? { name: { contains: search, mode: 'insensitive' as const } }
          : {}),
      },
      select: {
        id: true,
        name: true,
        is_active: true,
        organization_id: true,
        principal_id: true,
      },
      orderBy: { name: 'asc' },
      take: 100,
    });

    const [studentCounts, staffCounts] = await Promise.all([
      this.prisma.students.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId, current_status: 'active' },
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

    const principalIds = schools
      .map((s) => s.principal_id)
      .filter((id): id is string => !!id);
    const principals =
      principalIds.length > 0
        ? await this.prisma.profiles.findMany({
            where: { id: { in: principalIds } },
            select: { id: true, full_name: true },
            take: 500,
          })
        : [];
    const principalMap = new Map(principals.map((p) => [p.id, p.full_name]));

    return schools.map((school) => ({
      id: school.id,
      name: school.name,
      status: school.is_active ? 'active' : 'inactive',
      student_count: studentCountMap.get(school.organization_id) ?? 0,
      staff_count: staffCountMap.get(school.organization_id) ?? 0,
      principal_name: school.principal_id
        ? (principalMap.get(school.principal_id) ?? null)
        : null,
    }));
  }

  async getDashboardMetrics(tenantId: string) {
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    const recentEnrollments = await this.prisma.students.count({
      where: { tenant_id: tenantId, enrollment_date: { gte: threeMonthsAgo } },
    });
    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, organization_id: true },
      take: 100,
    });
    const allInvoices = await this.prisma.invoices.findMany({
      where: { tenant_id: tenantId },
      select: { total_amount: true, amount_paid: true, organization_id: true },
      take: 500,
    });

    const invoicesByOrg = new Map<
      string,
      { totalInvoiced: number; totalPaid: number }
    >();
    for (const inv of allInvoices) {
      const orgId = inv.organization_id ?? '';
      if (!invoicesByOrg.has(orgId))
        invoicesByOrg.set(orgId, { totalInvoiced: 0, totalPaid: 0 });
      const entry = invoicesByOrg.get(orgId)!;
      entry.totalInvoiced += Number(inv.total_amount || 0);
      entry.totalPaid += Number(inv.amount_paid || 0);
    }

    const collectionRates = schools.map((school) => {
      const orgData = invoicesByOrg.get(school.organization_id ?? '') ?? {
        totalInvoiced: 0,
        totalPaid: 0,
      };
      return {
        schoolId: school.id,
        schoolName: school.name,
        rate:
          orgData.totalInvoiced > 0
            ? Math.round((orgData.totalPaid / orgData.totalInvoiced) * 100)
            : 0,
      };
    });

    return { recentEnrollments, collectionRates };
  }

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

  async getSchoolsWithPrincipals(tenantId: string) {
    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, is_active: true, organization_id: true },
      orderBy: { name: 'asc' },
      take: 100,
    });

    return Promise.all(
      schools.map(async (school) => {
        const principalRole = await this.prisma.user_roles.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: school.organization_id ?? undefined,
            role: 'principal',
          },
          select: { user_id: true },
        });
        let principalInfo: {
          name: string | null;
          email: string | null;
        } | null = null;
        if (principalRole) {
          const profile = await this.prisma.profiles.findUnique({
            where: { id: principalRole.user_id },
            select: { full_name: true, email: true },
          });
          if (profile)
            principalInfo = { name: profile.full_name, email: profile.email };
        }
        return {
          id: school.id,
          name: school.name,
          is_active: school.is_active,
          principal: principalInfo,
        };
      }),
    );
  }
}
