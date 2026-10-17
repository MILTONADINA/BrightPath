import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertScopedUuidPaginationAnchor } from '../common/scoped-pagination-anchor.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { paymentOrganizationWhere } from './finance-organization-scope.helper';
import { Prisma } from '@prisma/client';
import {
  assertSameReportGeneration,
  decodeReportGenerationCursor,
  toGenerationBoundPage,
} from './report-generation-cursor.helper';
import { paymentListGeneration } from './payments-export-generation.helper';

const GATEWAY_TYPES = ['stripe', 'mpesa', 'paypal', 'manual'] as const;
type GatewayType = (typeof GATEWAY_TYPES)[number];

const LIVE_ENVIRONMENTS = new Set(['live', 'production']);

type TxnFilter = {
  status?: string;
  invoiceId?: string;
  limit?: number;
  after?: string;
};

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
  async listTransactions(
    userId: string,
    filter: TxnFilter,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    const limit = Math.min(Math.max(filter.limit ?? 100, 1), 100);
    if (!t)
      return {
        data: [],
        meta: {
          total: 0,
          limit,
          hasMore: false,
          nextCursor: null,
          generation: '0'.repeat(32),
        },
        aggregates: [],
        settledAggregates: [],
      };
    const where = {
      tenant_id: t,
      deleted_at: null,
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.invoiceId ? { invoice_id: filter.invoiceId } : {}),
      ...paymentOrganizationWhere(actorScope, t),
    };
    const cursor = decodeReportGenerationCursor(filter.after);
    return this.prisma.$transaction(
      async (tx) => {
        const generation = await paymentListGeneration(tx, {
          tenantId: t,
          invoiceId: filter.invoiceId,
          // The response also carries settled-only revenue, so the generation
          // must cover every status in the same authority cohort.
          actorScope,
        });
        await assertScopedUuidPaginationAnchor(
          cursor,
          (id) =>
            tx.payments.findFirst({
              where: { ...where, id },
              select: { id: true },
            }),
          'Invalid gateway transaction pagination cursor',
        );
        assertSameReportGeneration(cursor, generation);
        const settledWhere = { ...where, status: 'completed' };
        const [rows, total, grouped, settledGrouped] = await Promise.all([
          tx.payments.findMany({
            where,
            ...(cursor ? { cursor: { id: cursor.id }, skip: 0 } : {}),
            orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
            take: limit + 1,
          }),
          tx.payments.count({ where }),
          tx.payments.groupBy({
            by: ['currency'],
            where,
            _sum: { amount: true },
            _count: { _all: true },
          }),
          tx.payments.groupBy({
            by: ['currency'],
            // Revenue is settled money, independent of the transaction-feed
            // status filter. Pending/failed/refunded attempts are not revenue.
            where: settledWhere,
            _sum: { amount: true },
            _count: { _all: true },
          }),
        ]);
        const mapped = rows.map((r) => ({
          id: r.id,
          tenant_id: r.tenant_id,
          amount: r.amount?.toString() ?? '0',
          currency: r.currency ?? 'KES',
          status: r.status ?? 'completed',
          payment_method: r.payment_method ?? undefined,
          external_id: r.payment_reference ?? undefined,
          created_at: r.created_at,
        }));
        const page = toGenerationBoundPage(mapped, limit, total, generation);
        return {
          ...page,
          aggregates: grouped.map((group) => ({
            currency: group.currency ?? 'KES',
            amount: group._sum.amount?.toString() ?? '0',
            count: group._count._all,
          })),
          settledAggregates: settledGrouped.map((group) => ({
            currency: group.currency ?? 'KES',
            amount: group._sum.amount?.toString() ?? '0',
            count: group._count._all,
          })),
        };
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 10_000,
      },
    );
  }
}
