import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';

export interface OrgSchoolWithCounts {
  id: string;
  name: string;
  status: string;
  student_count: number;
  staff_count: number;
}

export interface CountryPresetRef {
  country_preset_id: string | null;
}

export interface TenantConfigEnvelope {
  config: Record<string, unknown>;
}

/**
 * Reads backing the org-admin / settings pages: schools-with-counts, the
 * caller's country preset id, and the tenant config envelope. Tenant is always
 * resolved server-side from the JWT (userId → profiles.tenant_id, with a JWT
 * tenant_id fallback) — never from the request body/params. When the caller has
 * no resolvable tenant the reads degrade to well-formed empty values instead of
 * throwing, so fresh accounts render with sensible defaults.
 */
@Injectable()
export class OrganizationConfigService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(
    userId: string,
    jwtTenantId?: string,
  ): Promise<string | null> {
    if (jwtTenantId) return jwtTenantId;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /**
   * Per-school active student + non-deleted staff counts for the caller tenant.
   * The legacy `schools` table is not always provisioned at signup, so this
   * returns `[]` for fresh accounts rather than erroring.
   *
   * INV-TENANCY-013: every query carries the schools of the route-authorizing
   * role rows; a school-bound principal lists and counts only those schools,
   * and a missing scope matches nothing.
   */
  async getSchoolsWithCounts(
    userId: string,
    jwtTenantId?: string,
    scope: ActorOrganizationScope = { tenantWide: false, organizationIds: [] },
  ): Promise<OrgSchoolWithCounts[]> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return [];
    const school = requiredOrganizationRecordScopeWhere(scope);

    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId, ...school },
      select: {
        id: true,
        name: true,
        is_active: true,
        organization_id: true,
      },
      orderBy: { name: 'asc' },
      take: 100,
    });

    const [studentCounts, staffCounts] = await Promise.all([
      this.prisma.students.groupBy({
        by: ['organization_id'],
        where: {
          tenant_id: tenantId,
          ...school,
          deleted_at: null,
          current_status: 'active',
        },
        _count: { id: true },
      }),
      this.prisma.staff.groupBy({
        by: ['organization_id'],
        where: { tenant_id: tenantId, ...school, deleted_at: null },
        _count: { id: true },
      }),
    ]);

    const studentMap = new Map<string | null, number>(
      studentCounts.map((s) => [s.organization_id, s._count.id]),
    );
    const staffMap = new Map<string | null, number>(
      staffCounts.map((s) => [s.organization_id, s._count.id]),
    );

    return schools.map((school) => ({
      id: school.id,
      name: school.name,
      status: school.is_active ? 'active' : 'inactive',
      student_count: studentMap.get(school.organization_id) ?? 0,
      staff_count: staffMap.get(school.organization_id) ?? 0,
    }));
  }

  /** The caller tenant's selected country preset id (or null when unset). */
  async getCountryPreset(
    userId: string,
    jwtTenantId?: string,
  ): Promise<CountryPresetRef> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return { country_preset_id: null };

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { country_preset_id: true },
    });
    return { country_preset_id: tenant?.country_preset_id ?? null };
  }

  /**
   * Tenant config envelope ({ config }). The portal persists the
   * privacy/localization config under `tenants.settings.config`; reads return
   * the same envelope shape it writes. `requestedTenantId` is validated against
   * the caller's resolved tenant so configs are never leaked cross-tenant.
   */
  async getTenantConfig(
    userId: string,
    requestedTenantId: string,
    jwtTenantId?: string,
  ): Promise<TenantConfigEnvelope> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId || tenantId !== requestedTenantId) {
      return { config: {} };
    }

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });

    const settings = (tenant?.settings as Record<string, unknown> | null) ?? {};
    const config =
      (settings.config as Record<string, unknown> | undefined) ?? {};
    return { config };
  }
}
