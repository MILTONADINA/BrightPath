import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { setTenantSettingsKey } from './tenant-settings-merge.helper';
import {
  DEFAULT_TAX_CONFIG,
  normalizeTaxConfig,
  type TaxConfig,
} from './organization-tax-config.helper';

export type { TaxConfig } from './organization-tax-config.helper';

/**
 * Read + write for the owner billing tax-configuration card. Persisted under
 * `tenants.settings.taxConfig` (same envelope pattern as the privacy/localization
 * config). Tenant is always resolved server-side from the JWT (userId →
 * profiles.tenant_id, JWT tenant_id fallback) — never from the request body.
 */
@Injectable()
export class OrganizationTaxConfigService {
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

  /** The caller tenant's tax config (defaults when unset / no tenant). */
  async getTaxConfig(userId: string, jwtTenantId?: string): Promise<TaxConfig> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return { ...DEFAULT_TAX_CONFIG };

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    const settings = (tenant?.settings as Record<string, unknown> | null) ?? {};
    return normalizeTaxConfig(settings.taxConfig);
  }

  /**
   * Persist the caller tenant's tax config under `tenants.settings.taxConfig`.
   * Returns null when the caller has no resolvable tenant (treated as not found).
   */
  async saveTaxConfig(
    userId: string,
    config: TaxConfig,
    jwtTenantId?: string,
  ): Promise<TaxConfig | null> {
    const tenantId = await this.resolveTenant(userId, jwtTenantId);
    if (!tenantId) return null;

    const next = normalizeTaxConfig(config);
    // Atomic single-statement merge of ONLY settings.taxConfig — never a
    // read-modify-write of the whole blob, so a concurrent save to another
    // sub-key (calendar/config/translations) is never clobbered.
    await setTenantSettingsKey(this.prisma, tenantId, 'taxConfig', next);
    return next;
  }
}
