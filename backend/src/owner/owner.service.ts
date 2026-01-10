import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OwnerService {
  constructor(private readonly prisma: PrismaService) {}

  // ========== ORGANIZATION ==========

  async findOrganization(organizationId: string) {
    return this.prisma.organizations.findUnique({
      where: { id: organizationId },
    });
  }

  async findOrganizations(tenantId: string) {
    return this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      orderBy: { name: 'asc' },
    });
  }

  async findOrganizationSchools(organizationId: string) {
    return this.prisma.schools.findMany({
      where: { organization_id: organizationId },
      orderBy: { name: 'asc' },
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
    });
    const orgIds = orgs.map((o) => o.id);
    return this.prisma.tenants.findMany({
      where: {
        id: { not: tenantId },
        organizations: { some: { id: { in: orgIds } } },
      },
      include: { schools: true },
      orderBy: { created_at: 'desc' },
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
  ) {
    return this.prisma.schools.update({
      where: { id: schoolId },
      data,
    });
  }

  async deleteSchool(schoolId: string) {
    return this.prisma.schools.delete({ where: { id: schoolId } });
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
    });
  }

  async assignPrincipal(schoolId: string, userId: string) {
    const staff = await this.prisma.staff.findFirst({
      where: { user_id: userId },
    });
    if (!staff) throw new NotFoundException('Staff member not found');
    // Update school principal_id
    await this.prisma.schools.update({
      where: { id: schoolId },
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
    });

    const results: {
      school_id: string;
      school_name: string;
      student_count: number;
      staff_count: number;
      total_revenue: number;
      collection_rate: number;
      attendance_rate: number;
      avg_gpa: number;
      active_plan: null;
    }[] = [];

    for (const school of schools) {
      const [studentCount, staffCount] = await Promise.all([
        this.prisma.students.count({ where: { tenant_id: tenantId } }),
        this.prisma.staff.count({
          where: { organization_id: school.organization_id ?? undefined },
        }),
      ]);
      results.push({
        school_id: school.id,
        school_name: school.name,
        student_count: studentCount,
        staff_count: staffCount,
        total_revenue: 0,
        collection_rate: 0,
        attendance_rate: 0,
        avg_gpa: 0,
        active_plan: null,
      });
    }
    return results;
  }

  getSharedResources(_tenantId: string) {
    return [];
  }
}
