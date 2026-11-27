import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { exactDecimal, monthStart, toIso } from './revenue-math.util';
import { PlatformRevenueFxService } from './platform-revenue-fx.service';
import { CurrencyBucket } from './platform-revenue-currency.helper';
import {
  getOutstandingSubscriptions,
  type OutstandingData,
} from './platform-outstanding-subscriptions.helper';

export type { OutstandingData } from './platform-outstanding-subscriptions.helper';

/**
 * A top-paying tenant by completed-payment total.
 * The portal top-tenants table (PlatformRevenueDashboard) reads
 * `id`/`name`/`country`/`level`/`monthlyRevenue`; legacy
 * `tenant_id`/`tenant_name`/`revenue`/`plan`/`joined_date` are retained for the
 * api-client type + other consumers.
 */
export interface TopTenantData {
  id: string;
  name: string;
  country: string;
  level: string;
  monthlyRevenue: string;
  tenant_id: string;
  tenant_name: string;
  revenue: string;
  plan: string;
  joined_date: string;
  /** Currency `monthlyRevenue`/`revenue` are denominated in (the reporting one). */
  currency: string;
  /** What the tenant actually collected, per collected currency. */
  byCurrency: CurrencyBucket[];
  /** Collected currencies with no rate — excluded from the ranked figure. */
  unconvertedCurrencies: string[];
}

const TOP_TENANT_LIMIT = 10;

/**
 * Tenant-billing revenue views (top payers + outstanding balances). Split from
 * PlatformRevenueService to stay within the per-file line limit. Every figure
 * comes from real tables; empty inputs yield empty results.
 */
@Injectable()
export class PlatformRevenueBillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fx: PlatformRevenueFxService,
  ) {}

  /** GET /platform/revenue/top-tenants — tenants ranked by completed payments. */
  async getTopTenants(): Promise<TopTenantData[]> {
    // The ranking has to compare CONVERTED revenue. Ordering by a raw
    // SUM(payments.amount) placed a school that collected 500,000 NGN
    // (~USD 320) at the same rank as one that collected 500,000 KES
    // (~USD 3,850), because the sum ignored payments.currency entirely.
    // Postgres cannot ORDER BY the converted expression (rates live in another
    // table, per currency), so the fold + sort happens here — bounded by the
    // tenant count, exactly like getRevenueByCountry.
    const byTenant = await this.fx.paymentRevenueByTenant({
      status: 'completed',
      deleted_at: null,
      payment_date: { gte: monthStart(new Date(), 0) },
    });
    const grouped = [...byTenant.entries()]
      .map(([tenant_id, converted]) => ({ tenant_id, converted }))
      .sort((a, b) =>
        exactDecimal(b.converted.revenue).comparedTo(
          exactDecimal(a.converted.revenue),
        ),
      )
      .slice(0, TOP_TENANT_LIMIT);
    if (grouped.length === 0) return [];

    const [tenants, presets] = await Promise.all([
      this.prisma.tenants.findMany({
        // prisma-scan-allow-unbounded: bounded by the in:tenant_id set from grouped payments
        where: { id: { in: grouped.map((g) => g.tenant_id) } },
        select: {
          id: true,
          name: true,
          type: true,
          country_code: true,
          created_at: true,
          tenant_subscription: {
            select: { plan_catalog: { select: { display_name: true } } },
          },
        },
      }),
      this.prisma.country_presets.findMany({
        // prisma-scan-allow-unbounded: small fixed reference table (country presets)
        select: { id: true, name: true },
      }),
    ]);
    const byId = new Map(tenants.map((t) => [t.id, t]));
    const countryByCode = new Map(presets.map((p) => [p.id, p.name]));

    return grouped.map((g) => {
      const t = byId.get(g.tenant_id);
      const revenue = g.converted.revenue;
      const code = t?.country_code ?? '';
      const country = code ? (countryByCode.get(code) ?? code) : '';
      return {
        id: g.tenant_id,
        name: t?.name ?? '',
        country,
        level: t?.type ?? '',
        monthlyRevenue: revenue,
        tenant_id: g.tenant_id,
        tenant_name: t?.name ?? '',
        revenue,
        plan: t?.tenant_subscription?.plan_catalog?.display_name ?? '',
        joined_date: t ? toIso(t.created_at) : '',
        currency: g.converted.currency,
        byCurrency: g.converted.byCurrency,
        unconvertedCurrencies: g.converted.unconvertedCurrencies,
      };
    });
  }

  /** GET /platform/revenue/outstanding — unpaid invoices rolled up per tenant. */
  async getOutstanding(): Promise<OutstandingData[]> {
    return getOutstandingSubscriptions(this.prisma, this.fx);
  }
}
