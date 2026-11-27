import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversResolvedOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
export interface DetailedTenantConfig {
  id: string | null;
  tenant_id: string | null;
  logo_url?: string;
  primary_color?: string;
  secondary_color?: string;
  timezone?: string;
  language?: string;
  date_format?: string;
  currency?: string;
  academic_year_start_month?: number;
  [key: string]: unknown;
}

export interface TranslationRecord {
  id: string;
  tenant_id: string;
  key: string;
  language: string;
  value: string;
  created_at: string;
  updated_at: string;
}

export interface SchoolParentInfo {
  id: string;
  user_id: string | null;
  full_name: string;
  email: string | null;
  phone: string;
  relationship: string | null;
}

/**
 * Reads backing the org settings / parents pages: the detailed tenant config
 * (tenant columns merged with the persisted `settings.config` envelope),
 * i18n translation overrides, and the guardians for a given school. Tenant is
 * always resolved server-side from the JWT (userId → profiles.tenant_id, with a
 * JWT tenant_id fallback) — never from the request body/params. Reads degrade to
 * well-formed empty values for fresh/tenant-less accounts instead of throwing.
 */
@Injectable()
export class OrganizationDetailService {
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

  /** Detailed tenant config: the tenant's localization columns flattened with the
   * branding/config persisted under `tenants.settings.config`. Empty defaults
   * for tenant-less callers so settings screens render without throwing.
   */
  async getDetailedConfig(
    userId: string,
    jwtTenantId?: string,
  ): Promise<DetailedTenantConfig> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return { id: null, tenant_id: null };

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        timezone: true,
        currency: true,
        settings: true,
      },
    });
    if (!tenant) return { id: null, tenant_id: tenantId };

    const settings = (tenant.settings as Record<string, unknown> | null) ?? {};
    const config =
      (settings.config as Record<string, unknown> | undefined) ?? {};

    return {
      ...config,
      id: tenant.id,
      tenant_id: tenant.id,
      timezone: (config.timezone as string | undefined) ?? tenant.timezone,
      currency: (config.currency as string | undefined) ?? tenant.currency,
    };
  }

  /**
   * i18n translation overrides for a language. There is no dedicated
   * translations table, so overrides are persisted inside
   * `tenants.settings.translations` (written by
   * OrganizationTranslationsWriteService). Returns a well-formed empty list
   * (`[]`) when none are stored. When `language` is passed, only overrides for
   * that language are returned.
   */
  async getTranslations(
    userId: string,
    language?: string,
    jwtTenantId?: string,
  ): Promise<TranslationRecord[]> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return [];
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    const settings = (tenant?.settings as Record<string, unknown> | null) ?? {};
    const list = Array.isArray(settings.translations)
      ? (settings.translations as TranslationRecord[])
      : [];
    return language ? list.filter((t) => t.language === language) : list;
  }

  /**
   * Distinct guardians of students at a school. The school is resolved within
   * the caller tenant first (cross-tenant, missing and sibling ids get one 404),
   * matched by the school's `organization_id` and de-duplicated by guardian.
   */
  async getSchoolParents(
    userId: string,
    schoolId: string,
    jwtTenantId?: string,
    organizationScope: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [],
    },
  ): Promise<SchoolParentInfo[]> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return [];

    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    // INV-TENANCY-013: missing, foreign-tenant and sibling ids refuse alike.
    const organizationId = school?.organization_id;
    assertScopeCoversResolvedOrganization(organizationScope, organizationId, 'School not found'); // prettier-ignore

    const studentScope = {
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        deleted_at: null,
      },
    };
    // Narrow guardian projection (HIGH PII clamp): only the columns serialized
    // into SchoolParentInfo are loaded, so the sensitive guardians columns
    // (national_id / address / city / postal_code / occupation / employer /
    // work_phone / phone_secondary) never leave the database. Mirrors
    // STUDENT_GUARDIANS_DETAIL_INCLUDE.
    const parents = await this.prisma.guardians.findMany({
      // INV-TRUTH-004: select distinct guardian rows through the scoped student
      // relation before take:1000; children sharing a guardian cannot consume it.
      where: {
        tenant_id: tenantId,
        student_guardians: {
          some: { tenant_id: tenantId, students: studentScope.where },
        },
      },
      select: {
        id: true,
        user_id: true,
        first_name: true,
        last_name: true,
        email: true,
        phone_primary: true,
        student_guardians: {
          where: { tenant_id: tenantId, students: studentScope.where },
          select: { relationship: true },
          orderBy: { id: 'asc' },
          take: 1,
        },
      },
      take: 1000,
    });

    return parents.map((guardian) => ({
      id: guardian.id,
      user_id: guardian.user_id,
      full_name: `${guardian.first_name} ${guardian.last_name}`.trim(),
      email: guardian.email,
      phone: guardian.phone_primary,
      relationship: guardian.student_guardians[0]?.relationship ?? '',
    }));
  }
}
