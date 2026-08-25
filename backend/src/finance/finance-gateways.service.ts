import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { resolveGatewayProvider } from './canonical-gateway-settings.helper';

type Result = { success: boolean };

/**
 * Enablement state for `payment_gateways` rows (the per-provider gateway
 * records, distinct from the encrypted-credential `payment_gateway_settings`).
 * Kept as a small sibling of FinanceGatewaySettingsService so neither file
 * exceeds the service line budget. Tenant is always derived from the JWT.
 */
@Injectable()
export class FinanceGatewaysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: FinanceGatewaySettingsService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Enable/disable a payment gateway for the caller's tenant. */
  async toggle(
    userId: string,
    gatewayId: string,
    enabled: boolean,
  ): Promise<Result> {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const provider = await resolveGatewayProvider(this.prisma, t, gatewayId);
    await this.settings.upsertForTenant(t, provider, { is_enabled: enabled });
    return { success: true };
  }
}
