import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { monthKey, monthStart, pct, round2, sum } from './revenue-math.util';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import {
  foldMonthlyRevenue,
  mergeConvertedRevenue,
  type ConvertedRevenue,
} from './platform-revenue-currency.helper';
import type {
  MonthlyRevenueData,
  RevenueByCountryData,
  RevenueByPlanData,
} from './platform-revenue-series.types';

// Response shapes live in platform-revenue-series.types.ts (this file is at its
// 200-line service cap); re-exported so existing importers are unaffected.
export type {
  MonthlyRevenueData,
  RevenueByCountryData,
  RevenueByPlanData,
} from './platform-revenue-series.types';

const MONTHS_OF_HISTORY = 12;

/**
 * Time-series + dimensional revenue breakdowns (month series, plan, country).
 * Split from PlatformRevenueService to stay within the per-file line limit.
 * Every figure comes from real tables; empty inputs yield empty results.
 */
@Injectable()
export class PlatformRevenueSeriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fx: PlatformRevenueFxService,
  ) {}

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
      // `currency` is selected because a month's payments are NOT all in one
      // currency; summing amount alone produced a monthly total in no currency.
      select: { amount: true, payment_date: true, currency: true },
    });

    const months: string[] = [];
    for (let i = 0; i < MONTHS_OF_HISTORY; i++) {
      months.push(monthKey(monthStart(now, -(MONTHS_OF_HISTORY - 1) + i)));
    }
    const fx = await this.fx.rateTable(payments.map((p) => p.currency));
    return foldMonthlyRevenue(payments, months, fx, monthKey);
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
    const [revenueByTenant, tenants, presets] = await Promise.all([
      // Per-tenant conversion first: countries bill in different currencies, so
      // a country total (and its `percentage` share of platform revenue) is only
      // arithmetic if every contribution is in the same reporting currency.
      this.fx.paymentRevenueByTenant({
        status: 'completed',
        deleted_at: null,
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

    const byCountry = new Map<
      string,
      { parts: ConvertedRevenue[]; tenant_count: number }
    >();
    for (const t of tenants) {
      const code = t.country_code || 'XX';
      const entry = byCountry.get(code) ?? { parts: [], tenant_count: 0 };
      entry.tenant_count += 1;
      const tenantRevenue = revenueByTenant.get(t.id);
      if (tenantRevenue) entry.parts.push(tenantRevenue);
      byCountry.set(code, entry);
    }

    const merged = Array.from(byCountry.entries()).map(
      ([country_code, e]) =>
        [country_code, e.tenant_count, mergeConvertedRevenue(e.parts)] as const,
    );
    const total = sum(merged.map(([, , m]) => m.revenue));
    return merged.map(([country_code, tenant_count, m]) => ({
      country_code,
      country: nameByCode.get(country_code) ?? country_code,
      revenue: round2(m.revenue),
      count: tenant_count,
      tenant_count,
      percentage: pct(m.revenue, total),
      currency: m.currency,
      byCurrency: m.byCurrency,
      unconvertedCurrencies: m.unconvertedCurrencies,
    }));
  }
}
