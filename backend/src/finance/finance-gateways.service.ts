import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type Result = { success: boolean };

/**
 * Enablement state for `payment_gateways` rows (the per-provider gateway
 * records, distinct from the encrypted-credential `payment_gateway_settings`).
 * Kept as a small sibling of FinanceGatewaySettingsService so neither file
 * exceeds the service line budget. Tenant is always derived from the JWT.
 */
@Injectable()
export class FinanceGatewaysService {
  constructor(private readonly prisma: PrismaService) {}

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
    const { count } = await this.prisma.payment_gateways.updateMany({
      where: { id: gatewayId, tenant_id: t },
      data: { is_active: enabled, updated_at: new Date() },
    });
    if (count === 0) throw new NotFoundException('Gateway not found');
    return { success: true };
  }
}
