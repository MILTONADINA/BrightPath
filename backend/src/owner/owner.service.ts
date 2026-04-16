import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OwnerService {
  constructor(private readonly prisma: PrismaService) {}

  // ========== ORGANIZATION ==========

  async findOrganization(organizationId: string, tenantId?: string) {
    if (tenantId) {
      return this.prisma.organizations.findFirst({
        where: { id: organizationId, tenant_id: tenantId },
      });
    }
    return this.prisma.organizations.findUnique({
      where: { id: organizationId },
    });
  }

  async findOrganizations(tenantId: string) {
    return this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  async findOrganizationSchools(organizationId: string) {
    return this.prisma.schools.findMany({
      where: { organization_id: organizationId },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }

  // ========== NETWORK STATS ==========

  async getNetworkStats(tenantId: string) {
    const [schools, students, staff] = await Promise.all([
      this.prisma.schools.count({ where: { tenant_id: tenantId } }),
      this.prisma.students.count({
        where: { tenant_id: tenantId, current_status: 'active' },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, employment_status: 'permanent' },
      }),
    ]);

    return {
      totalSchools: schools,
      totalStudents: students,
      totalStaff: staff,
    };
  }

  // ========== SCHOOLS DIRECTORY ==========

  async findSchoolsDirectory(tenantId: string, search?: string) {
    return this.prisma.schools.findMany({
      where: {
        tenant_id: tenantId,
        name: search ? { contains: search, mode: 'insensitive' } : undefined,
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findSchoolById(schoolId: string, tenantId: string) {
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
    });

    if (!school) {
      throw new NotFoundException('School not found');
    }

    return school;
  }

  // ========== SUBSCRIPTION ==========

  async getNetworkSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findFirst({
      where: { tenant_id: tenantId, status: 'active' },
      include: { plan_catalog: { select: { name: true, display_name: true } } },
    });
  }

  // ========== AGGREGATED METRICS ==========

  async getAggregatedMetrics(
    tenantId: string,
    dateRange?: { start: string; end: string },
  ) {
    const startDate = dateRange?.start
      ? new Date(dateRange.start)
      : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = dateRange?.end ? new Date(dateRange.end) : new Date();

    // Get attendance rate
    const attendanceRecords = await this.prisma.attendance_records.findMany({
      where: {
        tenant_id: tenantId,
        date: { gte: startDate, lte: endDate },
      },
      select: { status: true },
      take: 100,
    });

    const totalRecords = attendanceRecords.length;
    const presentRecords = attendanceRecords.filter(
      (r) => r.status === 'present',
    ).length;
    const attendanceRate =
      totalRecords > 0 ? (presentRecords / totalRecords) * 100 : 0;

    // Get revenue data
    const invoices = await this.prisma.invoices.findMany({
      where: {
        tenant_id: tenantId,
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

  // ========== INSTITUTIONS (TENANTS) ==========

  async getInstitutions(tenantId: string) {
    const orgs = await this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      select: { id: true },
      take: 100,
    });
    const orgIds = orgs.map((o) => o.id);
    return this.prisma.tenants.findMany({
      where: {
        id: { not: tenantId },
        organizations: { some: { id: { in: orgIds } } },
      },
      include: { schools: true },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createInstitution(
    data: {
      name: string;
      slug?: string;
      admin_email: string;
      admin_name: string;
      plan_id?: string;
    },
    _parentTenantId: string,
  ) {
    return this.prisma.tenants.create({
      data: {
        name: data.name,
        slug: data.slug ?? data.name.toLowerCase().replace(/\s+/g, '-'),
        type: 'k12',
        country_code: 'KE',
        status: 'active',
      },
    });
  }

  // ========== SCHOOLS CRUD ==========

  async createSchool(
    organizationId: string,
    tenantId: string,
    data: {
      name: string;
      address?: string;
      phone?: string;
      email?: string;
      type?: string;
    },
  ) {
    return this.prisma.schools.create({
      data: {
        name: data.name,
        address: data.address,
        phone: data.phone,
        email: data.email,
        type: data.type ?? 'k12',
        organization_id: organizationId,
        tenant_id: tenantId,
        is_active: true,
      },
    });
  }

  async updateSchool(
    schoolId: string,
    data: {
      name?: string;
      address?: string;
      phone?: string;
      email?: string;
      type?: string;
      is_active?: boolean;
    },
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // Verify tenant ownership before updating
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
    });
    if (!school) {
      throw new NotFoundException('School not found');
    }
    return this.prisma.schools.update({
      where: { id: schoolId },
      data,
    });
  }

  async deleteSchool(schoolId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // Verify tenant ownership before deleting
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
    });
    if (!school) {
      throw new NotFoundException('School not found');
    }
    return this.prisma.schools.deleteMany({ where: { id: schoolId, tenant_id: tenantId } });
  }

  // ========== PRINCIPAL ASSIGNMENT ==========

  async getAvailablePrincipals(organizationId: string) {
    return this.prisma.staff.findMany({
      where: {
        organization_id: organizationId,
        designation: { contains: 'principal', mode: 'insensitive' },
        deleted_at: null,
      },
      include: { profiles: { select: { full_name: true, email: true } } },
      take: 100,
    });
  }

  async assignPrincipal(schoolId: string, userId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId },
    });
    if (!staff) throw new NotFoundException('Staff member not found');
    // Update school principal_id — scoped by tenant
    await this.prisma.schools.update({
      where: { id: schoolId, tenant_id: tenantId },
      data: { principal_id: staff.profile_id },
    });
    return { success: true, staffId: staff.id };
  }

  async invitePrincipal(_schoolId: string, email: string, _name: string) {
    return Promise.resolve({ success: true, invited: email });
  }

  // ========== ANALYTICS ==========

  async getSchoolComparison(
    tenantId: string,
    _dateRange?: { start: string; end: string },
  ) {
    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, organization_id: true },
      take: 100,
    });

    // Batch groupBy for student and staff counts by organization_id
    const [studentCounts, staffCounts] = await Promise.all([
      this.prisma.students.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId },
        _count: { id: true },
      }),
      this.prisma.staff.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId },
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

  getSharedResources(_tenantId: string): unknown[] {
    return [];
  }

  // ========== OWNER CONTEXT ==========

  async getOwnerContext(userId: string) {
    const orgUser = await this.prisma.org_users.findFirst({
      where: { user_id: userId },
    });

    if (!orgUser) {
      throw new NotFoundException('No organization found for this user');
    }

    const organization = await this.prisma.organizations.findUnique({
      where: { id: orgUser.organization_id },
      select: { id: true, name: true, tenant_id: true },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    const school = await this.prisma.schools.findFirst({
      where: { organization_id: organization.id },
      select: { id: true },
    });

    return {
      organization_id: organization.id,
      organization_name: organization.name,
      tenant_id: organization.tenant_id,
      school_id: school?.id ?? null,
    };
  }

  // ========== DASHBOARD SCHOOLS ==========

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

    // Batch-fetch counts and principals instead of N+1 queries per school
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

    // Batch-fetch all principal profiles
    const principalIds = schools
      .map((s) => s.principal_id)
      .filter((id): id is string => !!id);

    const principals = principalIds.length > 0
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
      principal_name: school.principal_id ? (principalMap.get(school.principal_id) ?? null) : null,
    }));
  }

  // ========== DASHBOARD METRICS ==========

  async getDashboardMetrics(tenantId: string) {
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const recentEnrollments = await this.prisma.students.count({
      where: {
        tenant_id: tenantId,
        enrollment_date: { gte: threeMonthsAgo },
      },
    });

    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, organization_id: true },
      take: 100,
    });

    // Single query for all invoices scoped to tenant, then group in memory
    const allInvoices = await this.prisma.invoices.findMany({
      where: { tenant_id: tenantId },
      select: { total_amount: true, amount_paid: true, organization_id: true },
      take: 500,
    });

    // Group invoice totals by organization_id
    const invoicesByOrg = new Map<string, { totalInvoiced: number; totalPaid: number }>();
    for (const inv of allInvoices) {
      const orgId = inv.organization_id ?? '';
      if (!invoicesByOrg.has(orgId)) {
        invoicesByOrg.set(orgId, { totalInvoiced: 0, totalPaid: 0 });
      }
      const entry = invoicesByOrg.get(orgId)!;
      entry.totalInvoiced += Number(inv.total_amount || 0);
      entry.totalPaid += Number(inv.amount_paid || 0);
    }

    const collectionRates = schools.map((school) => {
      const orgData = invoicesByOrg.get(school.organization_id ?? '') ?? { totalInvoiced: 0, totalPaid: 0 };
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

  // ========== ANALYTICS AGGREGATED REPORT ==========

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

    // Build the 6-month date range
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5, 1);
    sixMonthsAgo.setHours(0, 0, 0, 0);
    const now = new Date();

    // Single query for all enrollments in the 6-month window, then group by month in memory
    const [recentStudents, recentInvoices] = await Promise.all([
      this.prisma.students.findMany({
        where: {
          tenant_id: tenantId,
          enrollment_date: { gte: sixMonthsAgo },
        },
        select: { enrollment_date: true },
        take: 500,
      }),
      this.prisma.invoices.findMany({
        where: {
          tenant_id: tenantId,
          created_at: { gte: sixMonthsAgo },
        },
        select: { amount_paid: true, created_at: true },
        take: 500,
      }),
    ]);

    // Group enrollments by month
    const enrollmentsByMonth = new Map<string, number>();
    for (const s of recentStudents) {
      if (s.enrollment_date) {
        const month = new Date(s.enrollment_date).toISOString().slice(0, 7);
        enrollmentsByMonth.set(month, (enrollmentsByMonth.get(month) ?? 0) + 1);
      }
    }

    // Group revenue by month
    const revenueByMonth = new Map<string, number>();
    for (const inv of recentInvoices) {
      if (inv.created_at) {
        const month = new Date(inv.created_at).toISOString().slice(0, 7);
        revenueByMonth.set(month, (revenueByMonth.get(month) ?? 0) + Number(inv.amount_paid || 0));
      }
    }

    // Build trends for the last 6 months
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

  // ========== SCHOOLS WITH PRINCIPALS ==========

  async getSchoolsWithPrincipals(tenantId: string) {
    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId },
      select: {
        id: true,
        name: true,
        is_active: true,
        organization_id: true,
      },
      orderBy: { name: 'asc' },
      take: 100,
    });

    const result = await Promise.all(
      schools.map(async (school) => {
        const principalRole = await this.prisma.user_roles.findFirst({
          where: {
            tenant_id: tenantId,
            school_id: school.organization_id ?? undefined,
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
          if (profile) {
            principalInfo = {
              name: profile.full_name,
              email: profile.email,
            };
          }
        }

        return {
          id: school.id,
          name: school.name,
          is_active: school.is_active,
          principal: principalInfo,
        };
      }),
    );

    return result;
  }
}
