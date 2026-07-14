import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const GATEWAY_TYPES = ['stripe', 'mpesa', 'paypal', 'manual'] as const;
type GatewayType = (typeof GATEWAY_TYPES)[number];

const LIVE_ENVIRONMENTS = new Set(['live', 'production']);

type TxnFilter = { status?: string; invoiceId?: string; limit?: number };

/**
 * Read models for the payment-gateway monitoring page: the enablement/config
 * state of `payment_gateways` rows and a transaction feed derived from recorded
 * `payments` (no dedicated gateway-transaction table exists, so payments are the
 * honest source). Tenant is always derived from the JWT; both queries are
 * tenant-scoped and capped.
 */
@Injectable()
export class FinancePaymentGatewaysService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private gatewayType(provider: string): GatewayType {
    const p = (provider ?? '').toLowerCase();
    return (GATEWAY_TYPES as readonly string[]).includes(p)
      ? (p as GatewayType)
      : 'manual';
  }

  /** All payment gateways for the caller's tenant with enablement/config state. */
  async listGateways(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.payment_gateways.findMany({
      where: { tenant_id: t },
      orderBy: { created_at: 'desc' },
      take: 1000,
    });
    return rows.map((r) => {
      const env = r.environment ?? 'sandbox';
      return {
        id: r.id,
        name: r.name,
        provider: r.provider,
        type: this.gatewayType(r.provider),
        environment: env,
        is_active: r.is_active ?? false,
        is_enabled: r.is_active ?? false,
        is_default: r.is_default ?? false,
        is_test_mode: !LIVE_ENVIRONMENTS.has(env),
        is_configured: !!(r.config_encrypted && r.config_encrypted.length > 0),
        created_at: r.created_at,
      };
    });
  }

  /** Transaction feed from recorded payments (tenant-scoped, soft-delete aware). */
  async listTransactions(userId: string, filter: TxnFilter) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const take = Math.min(Math.max(filter.limit ?? 100, 1), 1000);
    const rows = await this.prisma.payments.findMany({
      where: {
        tenant_id: t,
        deleted_at: null,
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.invoiceId ? { invoice_id: filter.invoiceId } : {}),
      },
      orderBy: { created_at: 'desc' },
      take,
    });
    return rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      amount: Number(r.amount ?? 0),
      currency: r.currency ?? 'KES',
      status: r.status ?? 'completed',
      payment_method: r.payment_method ?? undefined,
      external_id: r.payment_reference ?? undefined,
      created_at: r.created_at,
    }));
  }
}
