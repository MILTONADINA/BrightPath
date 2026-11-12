import { Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDecisionsService } from './provider-decisions.service';

/** A single payment gateway available to the tenant (no secrets). */
export interface CountryPaymentGateway {
  provider: string;
  name: string;
  /**
   * Feature 73 FR-019: true only when a current provider decision advertises
   * at least one operation. A settings row's own is_active is a candidate.
   */
  is_active: boolean;
  /** Operations a current decision advertises (empty for a candidate). */
  advertised_operations: string[];
}

/** Response shape consumed by the portal's usePaymentIntegrations hook. */
export interface CountryIntegrationConfig {
  id: string;
  name: string;
  payment_gateways: CountryPaymentGateway[];
}

/**
 * Resolves the payment-gateway configuration available for a tenant's country.
 *
 * Tenant is always derived from the JWT (never the request path), so a caller
 * can never read another tenant's gateway list by passing a different id. The
 * encrypted gateway config blob (`config_encrypted`) is deliberately NOT
 * projected — only public metadata is returned.
 */
@Injectable()
export class IntegrationsCountryConfigService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly decisions?: ProviderDecisionsService,
  ) {}

  /** FR-019: no decision service or no current decision => advertise nothing. */
  private async advertised(tenantId: string, provider: string) {
    return this.decisions ? this.decisions.advertised(tenantId, provider) : [];
  }

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * The tenant's country integration config: its country (code + name) plus the
   * payment gateways configured for it. Returns null when the caller has no
   * tenant or the tenant row is missing (honest empty state).
   */
  async countryConfig(
    userId: string,
  ): Promise<CountryIntegrationConfig | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;

    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { country_code: true },
    });
    if (!tenant) return null;

    const countryCode = tenant.country_code;
    const preset = await this.prisma.country_presets.findUnique({
      where: { id: countryCode },
      select: { name: true },
    });

    const gateways = await this.prisma.payment_gateways.findMany({
      where: { tenant_id: tenantId },
      select: { provider: true, name: true, is_active: true },
      orderBy: { created_at: 'asc' },
      take: 100,
    });

    const payment_gateways: CountryPaymentGateway[] = [];
    for (const g of gateways) {
      const advertised_operations = await this.advertised(tenantId, g.provider);
      payment_gateways.push({
        provider: g.provider,
        name: g.name,
        // The stored flag alone never advertises support (BP-BLUEPRINT-0441).
        is_active: (g.is_active ?? false) && advertised_operations.length > 0,
        advertised_operations,
      });
    }
    return {
      id: countryCode,
      name: preset?.name ?? countryCode,
      payment_gateways,
    };
  }
}
