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
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  city: string | null;
  // Academic/System/Communication preferences (from the settings JSON) so the
  // portal SchoolSettings controls round-trip instead of resetting on reload.
  preferences: Record<string, unknown>;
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
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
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
   * Minimal basic info for a single school the caller's tenant owns. The
   * "school" is an `organizations` row — `profiles.school_id` is the legacy
   * alias for the canonical `organization_id` (see the dual-write in
   * OrganizationInitService). The legacy `schools` table is not provisioned at
   * signup, so reading it here 404'd every fresh account. Tenant scoping is
   * enforced in the `where` clause — an org belonging to another tenant is
   * treated as not found (null), never leaked across tenants. Branding
   * (logo_url, motto) lives in the org `settings` JSON, not as columns.
   */
  async getSchoolBasic(
    tenantId: string,
    schoolId: string,
  ): Promise<SchoolBasic | null> {
    const org = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: {
        id: true,
        name: true,
        code: true,
        type: true,
        is_active: true,
        settings: true,
        address: true,
        phone: true,
        email: true,
        website: true,
        city: true,
      },
    });

    if (!org) {
      return null;
    }

    const settings = (org.settings as Record<string, unknown> | null) ?? {};
    const logoUrl =
      typeof settings.logo_url === 'string' ? settings.logo_url : null;
    const motto = typeof settings.motto === 'string' ? settings.motto : null;
    const preferences =
      settings.preferences && typeof settings.preferences === 'object'
        ? (settings.preferences as Record<string, unknown>)
        : {};

    return {
      id: org.id,
      name: org.name,
      logo_url: logoUrl,
      code: org.code ?? null,
      type: org.type ?? null,
      motto,
      is_active: org.is_active ?? true,
      address: org.address ?? null,
      phone: org.phone ?? null,
      email: org.email ?? null,
      website: org.website ?? null,
      city: org.city ?? null,
      preferences,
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
