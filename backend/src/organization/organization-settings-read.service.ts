import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface TenantConfigRecord {
  id: string;
  tenant_id: string;
  timezone?: string;
  currency?: string;
  [key: string]: unknown;
}

export interface SchoolSettingsRecord {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  logo_url?: string;
  timezone?: string;
  currency: string;
}

/**
 * Lightweight self-scoped reads for the org settings pages: the branding/config
 * envelope, the subscription tier, the primary school id, and the school
 * settings (incl. currency). Tenant is always resolved server-side from the JWT
 * (userId → profiles.tenant_id, JWT tenant_id fallback). Tenant-less callers get
 * null so fresh accounts render defaults instead of throwing.
 */
@Injectable()
export class OrganizationSettingsReadService {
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
   * The flat tenant config: the branding/localization fields persisted under
   * `tenants.settings.config`, with timezone/currency falling back to the tenant
   * columns. Null when the caller has no resolvable tenant.
   */
  async getConfig(
    userId: string,
    jwtTenantId?: string,
  ): Promise<TenantConfigRecord | null> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return null;
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { id: true, timezone: true, currency: true, settings: true },
    });
    if (!tenant) return null;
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

  /** The caller tenant's subscription tier ({ tier }). */
  async getTier(
    userId: string,
    jwtTenantId?: string,
  ): Promise<{ tier: string | null }> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return { tier: null };
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { subscription_tier: true },
    });
    return { tier: tenant?.subscription_tier ?? null };
  }

  /** The caller tenant's primary (oldest) school id ({ school_id }). */
  async getSchoolId(
    userId: string,
    jwtTenantId?: string,
  ): Promise<{ school_id: string | null }> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return { school_id: null };
    const school = await this.prisma.schools.findFirst({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'asc' },
      select: { id: true },
    });
    return { school_id: school?.id ?? null };
  }

  /**
   * School settings for the org settings page: the tenant's primary school
   * merged with the tenant-level timezone/currency. Falls back to the tenant
   * name/id when no school row exists. Null for tenant-less callers.
   */
  async getSettings(
    userId: string,
    jwtTenantId?: string,
  ): Promise<SchoolSettingsRecord | null> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return null;
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, timezone: true, currency: true },
    });
    if (!tenant) return null;
    const school = await this.prisma.schools.findFirst({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'asc' },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
        email: true,
        logo_url: true,
      },
    });
    return {
      id: school?.id ?? tenant.id,
      name: school?.name ?? tenant.name,
      ...(school?.address ? { address: school.address } : {}),
      ...(school?.phone ? { phone: school.phone } : {}),
      ...(school?.email ? { email: school.email } : {}),
      ...(school?.logo_url ? { logo_url: school.logo_url } : {}),
      timezone: tenant.timezone,
      currency: tenant.currency,
    };
  }
}
