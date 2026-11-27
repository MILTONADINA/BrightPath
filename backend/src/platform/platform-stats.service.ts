import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toValidDate } from '../common/date-query.helper';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import {
  ConvertedRevenue,
  normaliseCurrency,
} from './platform-revenue-currency.helper';
import {
  fetchQuotaBreaches,
  QuotaBreach,
} from './platform-quota-breaches.helper';
import { sumCatalogMrr } from './platform-mrr.helper';
import { fixedMoney } from './revenue-math.util';

@Injectable()
export class PlatformStatsService {
  private readonly logger = new Logger(PlatformStatsService.name);

  constructor(
    private prisma: PrismaService,
    private readonly fx: PlatformRevenueFxService,
  ) {}

  /**
   * Fast approximate row count via pg_class.reltuples. An exact COUNT(*) on
   * platform-wide tables (profiles/students/staff) does a full scan and times
   * out at scale; the planner-maintained estimate is instant and accurate
   * enough for a platform dashboard. Query failures propagate so an
   * unavailable estimate cannot be published as a real zero.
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
      throw error;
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
      monthlyRevenue: '0.00',
    };
  }

  /**
   * Completed-payment revenue in a range, grouped by the payment's own currency
   * and converted into ONE reporting currency. It used to return a bare
   * `SUM(amount)` across every tenant — KES + NGN + UGX added together and
   * handed to the portal as a single unlabelled number.
   *
   * Malformed startDate/endDate yield a clean 400 (via toValidDate); absent
   * values default to a year-to-date range (Jan 1 → now) instead of flowing
   * `new Date(undefined)` (Invalid Date) into the Prisma filter and surfacing as
   * an opaque 500.
   */
  // Deliberately `async`: toValidDate throws BadRequestException, and callers
  // (plus specs) rely on that surfacing as a REJECTED promise, not a synchronous
  // throw out of the call expression.
  async getPlatformRevenue(
    startDate?: string,
    endDate?: string,
  ): Promise<ConvertedRevenue> {
    const now = new Date();
    const gte =
      toValidDate(startDate, 'startDate') ??
      new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
    const lte = toValidDate(endDate, 'endDate') ?? new Date();
    return this.fx.paymentRevenue({
      status: 'completed',
      deleted_at: null,
      payment_date: { gte, lte },
    });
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
      // total_revenue is denominated in total_revenue_currency; a currency with
      // no rate row is listed in total_revenue_unconverted_currencies rather
      // than folded into the total at parity.
      total_revenue: revenue.revenue,
      total_revenue_currency: revenue.currency,
      total_revenue_by_currency: revenue.byCurrency,
      total_revenue_unconverted_currencies: revenue.unconvertedCurrencies,
      mrr: fixedMoney(mrr),
      arr: fixedMoney(mrr.times(12)),
      // This endpoint has no comparable-period aggregate. `null` is the
      // truthful contract until churn/growth are measured canonically.
      churn_rate: null,
      growth_rate: null,
    };
  }

  /**
   * Monthly Recurring Revenue from ACTIVE subscriptions' plan prices — the same
   * source PlatformInsightsService.getMrr() uses, so both platform dashboards
   * agree. Deliberately NOT year-to-date payments/12: that understates MRR ~12x
   * early in the year and only reconciles with ARR on Dec 31.
   */
  private async getActiveSubscriptionMrr(): Promise<Prisma.Decimal> {
    const subs = await this.prisma.tenant_subscription.findMany({
      // prisma-scan-allow-unbounded: MRR must aggregate ALL active subscriptions platform-wide
      where: { status: 'active' },
      select: { plan_catalog: { select: { monthly_price_cents: true } } },
    });
    return sumCatalogMrr(subs);
  }

  async getPaymentIssues() {
    return this.prisma.payments
      .findMany({
        where: { status: 'failed', deleted_at: null },
        select: {
          id: true,
          amount: true,
          currency: true,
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
          amount: fixedMoney(p.amount),
          // Each row is a single payment in its OWN currency — no conversion is
          // needed or wanted here, but the code must travel with the amount:
          // the portal formats these with a KES-defaulting formatter, so a
          // failed 500,000 NGN charge was displayed as "KES 500,000".
          currency: normaliseCurrency(p.currency),
          due_date: p.created_at,
        })),
      );
  }

  /** Tenants whose usage exceeds their plan entitlement limits. */
  getQuotaBreaches(): Promise<QuotaBreach[]> {
    return fetchQuotaBreaches(this.prisma, this.logger);
  }
}
