import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TenantOnboardingQueryDto } from './dto/tenant-onboarding-query.dto';
import {
  loadTenantOnboardingPage,
  type TenantOnboardingPage,
} from './organization-onboarding-status.helper';

export type {
  TenantOnboarding,
  TenantOnboardingPage,
} from './organization-onboarding-status.helper';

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

@Injectable()
export class OrganizationMetricsService {
  constructor(private prisma: PrismaService) {}

  async getOrgMetrics(tenantId: string): Promise<OrgMetrics> {
    // schoolList is a bounded display preview; the totals are DB-side counts
    // over the FULL set. Deriving totalSchools from a take:100 page capped the
    // headline at 100 while totalStudents/totalStaff (count()) showed the true
    // population — an inconsistent, undercounted headline for a group/board
    // tenant with >100 schools. count() mirrors the sibling org services.
    const [schools, schoolCount, activeSchoolCount, studentCount, staffCount] =
      await Promise.all([
        this.prisma.organizations.findMany({
          where: { tenant_id: tenantId },
          select: {
            id: true,
            name: true,
            is_active: true,
            _count: {
              select: {
                students: {
                  where: { deleted_at: null, current_status: 'active' },
                },
                staff: { where: { deleted_at: null } },
              },
            },
          },
          take: 100,
        }),
        this.prisma.organizations.count({ where: { tenant_id: tenantId } }),
        this.prisma.organizations.count({
          where: { tenant_id: tenantId, is_active: true },
        }),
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
      status: s.is_active ? 'active' : 'suspended',
      student_count: s._count.students,
      staff_count: s._count.staff,
    }));

    return {
      totalSchools: schoolCount,
      totalStudents: studentCount,
      totalStaff: staffCount,
      activeSchools: activeSchoolCount,
      schools: schoolList,
    };
  }

  getTenantOnboardingStatus(
    query?: TenantOnboardingQueryDto,
  ): Promise<TenantOnboardingPage> {
    return loadTenantOnboardingPage(this.prisma, query);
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
