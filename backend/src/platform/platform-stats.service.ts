import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toValidDate } from '../common/date-query.helper';

@Injectable()
export class PlatformStatsService {
  private readonly logger = new Logger(PlatformStatsService.name);

  constructor(private prisma: PrismaService) {}

  /**
   * Fast approximate row count via pg_class.reltuples. An exact COUNT(*) on
   * platform-wide tables (profiles/students/staff) does a full scan and times
   * out at scale; the planner-maintained estimate is instant and accurate
   * enough for a platform dashboard. Falls back to 0 on any error.
   */
  private async approxCount(table: string): Promise<number> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ estimate: bigint }>>(
        Prisma.sql`SELECT reltuples::bigint AS estimate FROM pg_class WHERE relname = ${table} AND relkind = 'r'`,
      );
      return Math.max(0, Number(rows[0]?.estimate ?? 0));
    } catch (error) {
      this.logger.warn(
        `approxCount(${table}) failed: ${(error as Error)?.message || String(error)}`,
      );
      return 0;
    }
  }

  async getPlatformStats() {
    const [totalTenants, activeTenants, totalUsers] = await Promise.all([
      this.prisma.tenants.count(),
      this.prisma.tenants.count({ where: { status: 'active' } }),
      this.approxCount('profiles'),
    ]);

    return {
      totalTenants,
      activeTenants,
      totalUsers,
      monthlyRevenue: 0,
    };
  }

  /**
   * Sum of completed payments in a range. Malformed startDate/endDate yield a
   * clean 400 (via toValidDate); absent values default to a year-to-date range
   * (Jan 1 → now) instead of flowing `new Date(undefined)` (Invalid Date) into
   * the Prisma filter and surfacing as an opaque 500.
   */
  async getPlatformRevenue(startDate?: string, endDate?: string) {
    const gte =
      toValidDate(startDate, 'startDate') ??
      new Date(new Date().getFullYear(), 0, 1);
    const lte = toValidDate(endDate, 'endDate') ?? new Date();
    const result = await this.prisma.payments.aggregate({
      _sum: { amount: true },
      where: {
        status: 'completed',
        deleted_at: null,
        payment_date: { gte, lte },
      },
    });
    return Number(result._sum.amount || 0);
  }

  async getPlatformMetrics() {
    const stats = await this.getPlatformStats();
    const revenue = await this.getPlatformRevenue();
    const mrr = await this.getActiveSubscriptionMrr();

    return {
      total_tenants: stats.totalTenants,
      active_tenants: stats.activeTenants,
      total_students: await this.approxCount('students'),
      total_staff: await this.approxCount('staff'),
      total_revenue: revenue,
      mrr,
      arr: Math.round(mrr * 12 * 100) / 100,
      churn_rate: 0,
      growth_rate: 0,
    };
  }

  /**
   * Monthly Recurring Revenue from ACTIVE subscriptions' plan prices — the same
   * source PlatformInsightsService.getMrr() uses, so both platform dashboards
   * agree. Deliberately NOT year-to-date payments/12: that understates MRR ~12x
   * early in the year and only reconciles with ARR on Dec 31.
   */
  private async getActiveSubscriptionMrr(): Promise<number> {
    const subs = await this.prisma.tenant_subscription.findMany({
      // prisma-scan-allow-unbounded: MRR must aggregate ALL active subscriptions platform-wide
      where: { status: 'active' },
      select: { plan_catalog: { select: { monthly_price_cents: true } } },
    });
    const mrr = subs.reduce(
      (sum, s) => sum + (s.plan_catalog?.monthly_price_cents ?? 0) / 100,
      0,
    );
    return Math.round(mrr * 100) / 100;
  }

  async getPaymentIssues() {
    return this.prisma.payments
      .findMany({
        where: { status: 'failed', deleted_at: null },
        select: {
          id: true,
          amount: true,
          created_at: true,
          tenant_id: true,
          tenants: { select: { name: true } },
        },
        orderBy: { created_at: 'desc' },
        take: 20,
      })
      .then((payments) =>
        payments.map((p) => ({
          tenant_id: p.tenant_id,
          tenant_name: p.tenants?.name || 'Unknown',
          issue_type: 'failed',
          amount: Number(p.amount),
          due_date: p.created_at,
        })),
      );
  }

  /**
   * Tenants whose usage exceeds their plan entitlement limits.
   *
   * Depends on a `quota_counters` usage-tracking table that is not yet
   * provisioned in this deployment (no migration, no producers). Rather than
   * fire a query guaranteed to fail — logging an error on every dashboard load
   * while masquerading as an empty result — we probe for the relation first
   * and degrade cleanly to [] when it is absent, mirroring the fallback style
   * of the sibling stat methods (approxCount).
   *
   * Entitlements are reached via the real tier source: plan_catalog carries no
   * `tier`, so we bridge tenant_subscription -> plan_catalog (by name) ->
   * plan_definitions.tier -> plan_entitlements.plan_tier.
   */
  async getQuotaBreaches() {
    try {
      const probe = await this.prisma.$queryRaw<
        Array<{ regclass: string | null }>
      >(
        Prisma.sql`SELECT to_regclass('public.quota_counters')::text AS regclass`,
      );
      if (!probe[0]?.regclass) return [];

      const breaches = await this.prisma.$queryRaw<
        Array<{
          tenant_id: string;
          tenant_name: string;
          counter_key: string;
          current_value: number;
          limit_value: number;
        }>
      >`
        SELECT
          qc.tenant_id, t.name as tenant_name,
          qc.counter_key, qc.current_value,
          pe.limit_value
        FROM quota_counters qc
        JOIN tenants t ON qc.tenant_id = t.id
        JOIN tenant_subscription ts ON ts.tenant_id = qc.tenant_id
        JOIN plan_catalog pc ON ts.plan_id = pc.id
        JOIN plan_definitions pd ON pd.name = pc.name
        JOIN plan_entitlements pe ON pe.plan_tier = pd.tier AND pe.feature_key = qc.counter_key
        WHERE qc.current_value > pe.limit_value AND pe.limit_value > 0
        ORDER BY qc.current_value DESC
        LIMIT 50
      `;
      return breaches;
    } catch (error) {
      this.logger.error(
        'getQuotaBreaches failed',
        (error as Error)?.message || error,
      );
      return [];
    }
  }
}
