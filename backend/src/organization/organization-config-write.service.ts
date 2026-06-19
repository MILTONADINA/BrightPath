import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TenantConfigEnvelope } from './organization-config.service';

/**
 * Writes + tier reads backing the org-admin / settings pages. Split out of
 * OrganizationConfigService to keep that file under the 200-line god-file
 * limit. Tenant is always resolved server-side from the JWT (userId →
 * profiles.tenant_id, JWT tenant_id fallback) — never from the request body.
 */
@Injectable()
export class OrganizationConfigWriteService {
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
   * Persist the tenant config envelope under `tenants.settings.config` (the same
   * place OrganizationConfigService.getTenantConfig reads from).
   * `requestedTenantId` must match the caller's resolved tenant — a mismatch is
   * treated as not found (null) so a caller can never write another tenant's
   * config.
   */
  async saveTenantConfig(
    userId: string,
    requestedTenantId: string,
    config: Record<string, unknown>,
    jwtTenantId?: string,
  ): Promise<TenantConfigEnvelope | null> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId || tenantId !== requestedTenantId) {
      return null;
    }

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    const settings = (tenant?.settings as Record<string, unknown> | null) ?? {};
    settings.config = config;

    await this.prisma.tenants.update({
      where: { id: tenantId },
      data: {
        settings: settings as Prisma.InputJsonValue,
        updated_at: new Date(),
      },
    });
    return { config };
  }

  /**
   * The caller tenant's subscription tier and plan limits, derived from the
   * `tenants` row (subscription_tier + max_* + features). Degrades to a free
   * default envelope when the caller has no resolvable tenant.
   */
  async getTierDetails(userId: string, jwtTenantId?: string) {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) {
      return {
        tier: 'free',
        limits: { max_schools: 0, max_students: 0, max_staff: 0 },
        features: {},
      };
    }

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: {
        subscription_tier: true,
        max_schools: true,
        max_students: true,
        max_staff: true,
        features: true,
      },
    });

    return {
      tier: tenant?.subscription_tier ?? 'free',
      limits: {
        max_schools: tenant?.max_schools ?? 0,
        max_students: tenant?.max_students ?? 0,
        max_staff: tenant?.max_staff ?? 0,
      },
      features: (tenant?.features as Record<string, unknown> | null) ?? {},
    };
  }
}
