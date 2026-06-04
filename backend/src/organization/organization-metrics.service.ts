import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface OrgSchool {
  id: string;
  name: string;
  student_count: number;
  staff_count: number;
  status: string;
}

export interface SchoolBasic {
  id: string;
  name: string;
  logo_url: string | null;
  code: string | null;
  type: string | null;
  motto: string | null;
  is_active: boolean;
}

export interface OrgMetrics {
  totalSchools: number;
  totalStudents: number;
  totalStaff: number;
  activeSchools: number;
  schools: OrgSchool[];
}

export interface TenantOnboarding {
  tenant_id: string;
  tenant_name: string;
  created_at: string;
  completion_percent: number;
  status: 'complete' | 'in_progress' | 'stalled';
  last_activity_at: string;
}

@Injectable()
export class OrganizationMetricsService {
  constructor(private prisma: PrismaService) {}

  async getOrgMetrics(tenantId: string): Promise<OrgMetrics> {
    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true },
      take: 100,
    });

    const [studentCount, staffCount] = await Promise.all([
      this.prisma.students.count({
        where: { tenant_id: tenantId, current_status: 'active' },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId },
      }),
    ]);

    const schoolList: OrgSchool[] = schools.map((s) => ({
      id: s.id,
      name: s.name,
      status: 'active',
      student_count: 0,
      staff_count: 0,
    }));

    return {
      totalSchools: schoolList.length,
      totalStudents: studentCount,
      totalStaff: staffCount,
      activeSchools: schoolList.length,
      schools: schoolList,
    };
  }

  async getTenantOnboardingStatus(): Promise<TenantOnboarding[]> {
    const tenants = await this.prisma.tenants.findMany({
      select: { id: true, name: true, created_at: true },
      orderBy: { created_at: 'desc' },
      take: 50,
    });

    return tenants.map((t) => ({
      tenant_id: t.id,
      tenant_name: t.name,
      created_at: t.created_at?.toISOString() || new Date().toISOString(),
      completion_percent: 100,
      status: 'complete' as const,
      last_activity_at: t.created_at?.toISOString() || new Date().toISOString(),
    }));
  }

  /**
   * Minimal basic info for a single school the caller's tenant owns. Tenant
   * scoping is enforced in the `where` clause — a school belonging to another
   * tenant is treated as not found (null), never leaked across tenants.
   */
  async getSchoolBasic(
    tenantId: string,
    schoolId: string,
  ): Promise<SchoolBasic | null> {
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: {
        id: true,
        name: true,
        logo_url: true,
        code: true,
        type: true,
        motto: true,
        is_active: true,
      },
    });

    if (!school) {
      return null;
    }

    return {
      id: school.id,
      name: school.name,
      logo_url: school.logo_url ?? null,
      code: school.code ?? null,
      type: school.type ?? null,
      motto: school.motto ?? null,
      is_active: school.is_active ?? true,
    };
  }

  async getOrganizationById(tenantId: string) {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        created_at: true,
        subscription_tier: true,
        features: true,
      },
    });

    if (!tenant) {
      return null;
    }

    return tenant;
  }
}
