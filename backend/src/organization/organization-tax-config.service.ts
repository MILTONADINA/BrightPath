import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface TaxConfig {
  enabled: boolean;
  type: 'vat' | 'sales' | 'gst' | 'custom';
  rate: number;
  includedInPrice: boolean;
  taxNumber: string;
  displayOnInvoice: boolean;
}

const DEFAULT_TAX_CONFIG: TaxConfig = {
  enabled: true,
  type: 'vat',
  rate: 16,
  includedInPrice: false,
  taxNumber: '',
  displayOnInvoice: true,
};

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

  private normalize(raw: unknown): TaxConfig {
    const r = (raw as Partial<TaxConfig> | null) ?? {};
    return {
      enabled:
        typeof r.enabled === 'boolean' ? r.enabled : DEFAULT_TAX_CONFIG.enabled,
      type:
        r.type === 'sales' ||
        r.type === 'gst' ||
        r.type === 'custom' ||
        r.type === 'vat'
          ? r.type
          : DEFAULT_TAX_CONFIG.type,
      rate: typeof r.rate === 'number' ? r.rate : DEFAULT_TAX_CONFIG.rate,
      includedInPrice:
        typeof r.includedInPrice === 'boolean'
          ? r.includedInPrice
          : DEFAULT_TAX_CONFIG.includedInPrice,
      taxNumber:
        typeof r.taxNumber === 'string'
          ? r.taxNumber
          : DEFAULT_TAX_CONFIG.taxNumber,
      displayOnInvoice:
        typeof r.displayOnInvoice === 'boolean'
          ? r.displayOnInvoice
          : DEFAULT_TAX_CONFIG.displayOnInvoice,
    };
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
    return this.normalize(settings.taxConfig);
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

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    const settings = (tenant?.settings as Record<string, unknown> | null) ?? {};
    const next = this.normalize(config);
    settings.taxConfig = next;

    await this.prisma.tenants.update({
      where: { id: tenantId },
      data: {
        settings: settings as Prisma.InputJsonValue,
        updated_at: new Date(),
      },
    });
    return next;
  }
}
