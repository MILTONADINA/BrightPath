import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RELEASE_AUTHORITY_ENFORCED,
  ProviderOperationStatus,
} from '../common/graph-provider-custody-policy-helper';
import {
  IntegrationCapabilityStatus,
  capabilityStatuses,
  loadDecisionsByProvider,
  projectProvider,
} from './integrations-capability-status.helper';

/** A single payment gateway available to the tenant (no secrets). */
export interface CountryPaymentGateway {
  provider: string;
  name: string;
  /**
   * FR-019: true only when a current provider decision advertises at least
   * one operation. A settings row's own is_active is a candidate.
   */
  is_active: boolean;
  /** FR-021 projected status (CANDIDATE when no account contract). */
  custody_status: ProviderOperationStatus;
  /** Operations a current decision advertises (empty for a candidate). */
  advertised_operations: string[];
}

/** Response shape consumed by the portal's usePaymentIntegrations hook. */
export interface CountryIntegrationConfig {
  id: string;
  name: string;
  payment_gateways: CountryPaymentGateway[];
}

/** US-73.6 reconcile view of one provider's capabilities. */
export interface ProviderReconciliationView {
  provider: string;
  capabilities: IntegrationCapabilityStatus[];
}

/**
 * Resolves the payment-gateway configuration available for a tenant's country.
 *
 * Tenant is always derived from the caller (never the request path). Only
 * public metadata is projected. Advertising follows the per-operation decision
 * matrix (FR-018, FR-019): one approved M-Pesa collection advertises exactly
 * that operation and never an Airtel, MTN, card, payout or other-currency one.
 * Nothing is advertised until ADR-007's release authority is enforced.
 */
@Injectable()
export class IntegrationsCountryConfigService {
  /** Compile-time ADR-007 state; never read from the environment. */
  protected readonly releaseAuthorityEnforced: boolean =
    RELEASE_AUTHORITY_ENFORCED;

  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * The tenant's country (code + name) plus its payment gateways. Returns null
   * when the caller has no tenant or the tenant row is missing.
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
    const byProvider = await loadDecisionsByProvider(
      this.prisma,
      tenantId,
      gateways.map((g) => g.provider),
    );
    const now = new Date();

    const payment_gateways = gateways.map((g): CountryPaymentGateway => {
      // Only decisions for the tenant's own country can be advertised here.
      const decisions = (byProvider.get(g.provider) ?? []).filter(
        (d) => d.country === countryCode,
      );
      const view = projectProvider(
        decisions,
        now,
        this.releaseAuthorityEnforced,
      );
      return {
        provider: g.provider,
        name: g.name,
        // The stored flag alone never advertises support (BP-BLUEPRINT-0441).
        is_active:
          (g.is_active ?? false) && view.advertised_operations.length > 0,
        custody_status: view.custody_status,
        advertised_operations: view.advertised_operations,
      };
    });
    return {
      id: countryCode,
      name: preset?.name ?? countryCode,
      payment_gateways,
    };
  }

  /**
   * FR-014 / US-73.6: read-only reconcile view. For each capability of the
   * provider it reports whether NEW effects are admitted and, separately,
   * whether reconciliation/containment of an already started effect is.
   * Stale evidence refuses the former and keeps the latter. Returns null when
   * the caller has no tenant.
   */
  async reconciliationView(
    userId: string,
    provider: string,
  ): Promise<ProviderReconciliationView | null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    const byProvider = await loadDecisionsByProvider(this.prisma, tenantId, [
      provider,
    ]);
    return {
      provider,
      capabilities: capabilityStatuses(
        byProvider.get(provider) ?? [],
        new Date(),
        this.releaseAuthorityEnforced,
      ),
    };
  }
}
