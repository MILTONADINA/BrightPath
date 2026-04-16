import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface OrgSchool {
  id: string;
  name: string;
  student_count: number;
  staff_count: number;
  status: string;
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
