import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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

  /**
   * Detailed tenant config: the tenant's localization columns flattened with the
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
   * the caller tenant first (cross-tenant ids yield `[]`), then students are
   * matched by the school's `organization_id` and de-duplicated by guardian.
   */
  async getSchoolParents(
    userId: string,
    schoolId: string,
    jwtTenantId?: string,
  ): Promise<SchoolParentInfo[]> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return [];

    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (!school?.organization_id) return [];

    const students = await this.prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: school.organization_id,
        deleted_at: null,
      },
      select: { id: true },
      take: 1000,
    });
    const studentIds = students.map((s) => s.id);
    if (!studentIds.length) return [];

    // Narrow guardian projection (HIGH PII clamp): only the columns serialized
    // into SchoolParentInfo are loaded, so the sensitive guardians columns
    // (national_id / address / city / postal_code / occupation / employer /
    // work_phone / phone_secondary) never leave the database. Mirrors
    // STUDENT_GUARDIANS_DETAIL_INCLUDE.
    const links = await this.prisma.student_guardians.findMany({
      where: { student_id: { in: studentIds }, tenant_id: tenantId },
      select: {
        relationship: true,
        guardians: {
          select: {
            id: true,
            user_id: true,
            first_name: true,
            last_name: true,
            email: true,
            phone_primary: true,
          },
        },
      },
      take: 1000,
    });

    const parents = new Map<string, SchoolParentInfo>();
    for (const link of links) {
      const g = link.guardians;
      if (parents.has(g.id)) continue;
      parents.set(g.id, {
        id: g.id,
        user_id: g.user_id,
        full_name: `${g.first_name} ${g.last_name}`.trim(),
        email: g.email,
        phone: g.phone_primary,
        relationship: link.relationship,
      });
    }
    return Array.from(parents.values());
  }
}
