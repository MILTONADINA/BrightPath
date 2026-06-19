import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { monthKey, monthStart, pct, round2, sum } from './revenue-math.util';

/** A single month-bucket of completed-payment revenue. */
export interface MonthlyRevenueData {
  month: string;
  revenue: number;
  new_revenue: number;
  churned_revenue: number;
}

/**
 * Revenue + subscriber count grouped by subscription plan.
 * Page (RevenueChartsSection RevenuePlan) reads `name`/`tier`/`count`/`revenue`;
 * legacy `plan_name`/`plan_id`/`subscriber_count` retained for API-client typing.
 */
export interface RevenueByPlanData {
  name: string;
  tier: string;
  count: number;
  plan_name: string;
  plan_id: string;
  revenue: number;
  subscriber_count: number;
  percentage: number;
}

/**
 * Revenue + tenant count grouped by tenant country.
 * Page (RevenueChartsSection RevenueCountry) reads `country`/`count`/`revenue`;
 * legacy `country_code`/`tenant_count` retained for API-client typing.
 */
export interface RevenueByCountryData {
  country: string;
  count: number;
  country_code: string;
  revenue: number;
  tenant_count: number;
  percentage: number;
}

const MONTHS_OF_HISTORY = 12;

/**
 * Time-series + dimensional revenue breakdowns (month series, plan, country).
 * Split from PlatformRevenueService to stay within the per-file line limit.
 * Every figure comes from real tables; empty inputs yield empty results.
 */
@Injectable()
export class PlatformRevenueSeriesService {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /platform/revenue/monthly — completed payments bucketed by month. */
  async getMonthlyRevenue(): Promise<MonthlyRevenueData[]> {
    const now = new Date();
    const start = monthStart(now, -(MONTHS_OF_HISTORY - 1));
    const payments = await this.prisma.payments.findMany({
      // prisma-scan-allow-unbounded: revenue series aggregates ALL completed payments
      where: {
        status: 'completed',
        deleted_at: null,
        payment_date: { gte: start },
      },
      select: { amount: true, payment_date: true },
    });

    const buckets = new Map<string, number>();
    for (let i = 0; i < MONTHS_OF_HISTORY; i++) {
      buckets.set(monthKey(monthStart(now, -(MONTHS_OF_HISTORY - 1) + i)), 0);
    }
    for (const p of payments) {
      const key = monthKey(p.payment_date);
      if (buckets.has(key))
        buckets.set(key, (buckets.get(key) ?? 0) + Number(p.amount));
    }

    let previous = 0;
    return Array.from(buckets.entries()).map(([month, revenue]) => {
      const rounded = round2(revenue);
      const delta = round2(rounded - previous);
      previous = rounded;
      return {
        month,
        revenue: rounded,
        new_revenue: delta > 0 ? delta : 0,
        churned_revenue: delta < 0 ? Math.abs(delta) : 0,
      };
    });
  }

  /** GET /platform/revenue/by-plan — MRR contribution grouped by plan. */
  async getRevenueByPlan(): Promise<RevenueByPlanData[]> {
    const subs = await this.prisma.tenant_subscription.findMany({
      // prisma-scan-allow-unbounded: platform-wide plan revenue breakdown
      where: { status: 'active' },
      select: {
        plan_id: true,
        plan_catalog: {
          select: {
            id: true,
            name: true,
            display_name: true,
            monthly_price_cents: true,
          },
        },
      },
    });

    const byPlan = new Map<
      string,
      {
        plan_name: string;
        tier: string;
        revenue: number;
        subscriber_count: number;
      }
    >();
    for (const s of subs) {
      const id = s.plan_catalog?.id ?? s.plan_id ?? 'unknown';
      const price = (s.plan_catalog?.monthly_price_cents ?? 0) / 100;
      const entry = byPlan.get(id) ?? {
        plan_name: s.plan_catalog?.display_name ?? 'Unknown',
        tier: s.plan_catalog?.name ?? id,
        revenue: 0,
        subscriber_count: 0,
      };
      entry.revenue += price;
      entry.subscriber_count += 1;
      byPlan.set(id, entry);
    }

    const total = sum(Array.from(byPlan.values()).map((e) => e.revenue));
    return Array.from(byPlan.entries()).map(([plan_id, e]) => ({
      plan_id,
      plan_name: e.plan_name,
      name: e.plan_name,
      tier: e.tier,
      count: e.subscriber_count,
      revenue: round2(e.revenue),
      subscriber_count: e.subscriber_count,
      percentage: pct(e.revenue, total),
    }));
  }

  /** GET /platform/revenue/by-country — completed revenue grouped by country. */
  async getRevenueByCountry(): Promise<RevenueByCountryData[]> {
    const [grouped, tenants, presets] = await Promise.all([
      this.prisma.payments.groupBy({
        by: ['tenant_id'],
        _sum: { amount: true },
        where: { status: 'completed', deleted_at: null },
      }),
      this.prisma.tenants.findMany({
        // prisma-scan-allow-unbounded: platform-wide country revenue breakdown
        select: { id: true, country_code: true },
      }),
      this.prisma.country_presets.findMany({
        // prisma-scan-allow-unbounded: small fixed reference table (country presets)
        select: { id: true, name: true },
      }),
    ]);

    const nameByCode = new Map(presets.map((p) => [p.id, p.name]));
    const revenueByTenant = new Map(
      grouped.map((g) => [g.tenant_id, Number(g._sum.amount ?? 0)]),
    );

    const byCountry = new Map<
      string,
      { revenue: number; tenant_count: number }
    >();
    for (const t of tenants) {
      const code = t.country_code || 'XX';
      const entry = byCountry.get(code) ?? { revenue: 0, tenant_count: 0 };
      entry.tenant_count += 1;
      entry.revenue += revenueByTenant.get(t.id) ?? 0;
      byCountry.set(code, entry);
    }

    const total = sum(Array.from(byCountry.values()).map((e) => e.revenue));
    return Array.from(byCountry.entries()).map(([country_code, e]) => ({
      country_code,
      country: nameByCode.get(country_code) ?? country_code,
      revenue: round2(e.revenue),
      count: e.tenant_count,
      tenant_count: e.tenant_count,
      percentage: pct(e.revenue, total),
    }));
  }
}
