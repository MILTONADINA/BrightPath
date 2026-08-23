import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BillingCurrencyRatesService } from '../billing/billing-currency-rates.service';
import { utcCalendarDay } from '../common/utc-calendar-day';
import {
  ConvertedRevenue,
  CurrencyRevenueRow,
  FxRates,
  PLATFORM_REPORTING_CURRENCY,
  type SeriesPaymentRow,
  foldRevenueByCurrency,
  normaliseCurrency,
} from './platform-revenue-currency.helper';

export interface PlatformPaymentRevenueWhere {
  status: 'completed';
  deleted_at: null;
  payment_date?: { gte?: Date; lte?: Date };
}

type PaymentRevenueRow = {
  tenant_id?: string;
  currency: string | null;
  revenue: unknown;
};

function settledPaymentFilters(where: PlatformPaymentRevenueWhere): Prisma.Sql {
  // Settlement/deletion predicates live here, rather than trusting every
  // dashboard caller to remember them before running a platform-wide query.
  return Prisma.sql`
    sp.status = 'completed'
    ${
      where.payment_date?.gte
        ? Prisma.sql`AND COALESCE(sp.processed_at, sp.created_at) >= ${where.payment_date.gte}`
        : Prisma.empty
    }
    ${
      where.payment_date?.lte
        ? Prisma.sql`AND COALESCE(sp.processed_at, sp.created_at) <= ${where.payment_date.lte}`
        : Prisma.empty
    }
  `;
}

/**
 * Turns multi-currency subscription receipts into platform figures denominated in ONE
 * currency (PLATFORM_REPORTING_CURRENCY), using the `currency_rates` table via
 * the existing BillingCurrencyRatesService reader.
 *
 * Before this existed the platform dashboards summed `payments.amount` across
 * tenants billing in KES/NGN/UGX/… and reported the result as a single number
 * with no currency, and ranked tenants by that number — see
 * platform-revenue-currency.helper.ts for the full symptom.
 *
 * BillingCurrencyRatesService is registered directly in PlatformModule rather
 * than imported from BillingModule: it is a stateless read-only reference reader
 * over PrismaService, so a module-scoped instance is equivalent and avoids
 * coupling the platform module to the whole billing subsystem.
 */
@Injectable()
export class PlatformRevenueFxService {
  private readonly logger = new Logger(PlatformRevenueFxService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly rates: BillingCurrencyRatesService,
  ) {}

  /**
   * Resolves a rate for every distinct currency in `currencies`.
   *
   * One lookup per DISTINCT currency (not per row): a platform-wide report sees
   * a handful of codes however many payments it aggregates.
   */
  async rateTable(currencies: Iterable<string | null>): Promise<FxRates> {
    const wanted = new Set<string>();
    for (const code of currencies) wanted.add(normaliseCurrency(code));

    const table = new Map<string, number | null>();
    for (const from of wanted) table.set(from, await this.lookupRate(from));

    return {
      currency: PLATFORM_REPORTING_CURRENCY,
      // An unknown code resolves to null (unconverted), never to 1 — a default
      // of 1 is exactly the bug this class exists to remove.
      rate: (from) => table.get(normaliseCurrency(from)) ?? null,
    };
  }

  /**
   * Rate from `from` into the reporting currency, or null when the pair is
   * absent. Tries the stored inverse pair before giving up, because rate tables
   * are conventionally populated in one direction only (KES→NGN but not
   * NGN→KES); an inverted mid-rate is the same rate, whereas returning null
   * would drop real revenue out of the total for no reason.
   */
  private async lookupRate(from: string): Promise<number | null> {
    const to = PLATFORM_REPORTING_CURRENCY;
    if (from === to) return 1;
    // effective_date is `@db.Date` (a calendar day): bound the lookup to today
    // so a future-dated rate row cannot be applied before it takes effect.
    const date = utcCalendarDay();
    const direct = await this.rates.getRate({ from, to, date });
    if (direct.rate !== null && direct.rate > 0) return direct.rate;
    const inverse = await this.rates.getRate({ from: to, to: from, date });
    if (inverse.rate !== null && inverse.rate > 0) return 1 / inverse.rate;
    this.logger.warn(
      `No currency_rates pair ${from}->${to}: ${from} revenue is reported separately and EXCLUDED from the ${to} total.`,
    );
    return null;
  }

  /** Completed SaaS receipt revenue for `where`, grouped by receipt currency. */
  async paymentRevenue(
    where: PlatformPaymentRevenueWhere,
  ): Promise<ConvertedRevenue> {
    const rows = await this.prisma.$queryRaw<PaymentRevenueRow[]>(Prisma.sql`
      SELECT sp.currency,
             COALESCE(SUM(sp.amount), 0) AS revenue
      FROM subscription_payments sp
      WHERE ${settledPaymentFilters(where)}
      GROUP BY sp.currency
    `);
    const currencyRows = this.toRows(rows);
    const fx = await this.rateTable(currencyRows.map((r) => r.currency));
    return foldRevenueByCurrency(currencyRows, fx);
  }

  /** Net completed payments used to build the platform's monthly buckets. */
  async paymentRevenueSeries(start: Date): Promise<SeriesPaymentRow[]> {
    return this.prisma.$queryRaw<SeriesPaymentRow[]>(Prisma.sql`
      SELECT sp.amount,
             COALESCE(sp.processed_at, sp.created_at) AS payment_date,
             sp.currency
      FROM subscription_payments sp
      WHERE ${settledPaymentFilters({
        status: 'completed',
        deleted_at: null,
        payment_date: { gte: start },
      })}
    `);
  }

  /**
   * Per-tenant completed-payment revenue, each tenant converted to the reporting
   * currency so tenants are actually COMPARABLE (this is what makes a ranking or
   * an "above average revenue" highlight meaningful across currencies).
   */
  async paymentRevenueByTenant(
    where: PlatformPaymentRevenueWhere,
  ): Promise<Map<string, ConvertedRevenue>> {
    const grouped = await this.prisma.$queryRaw<PaymentRevenueRow[]>(Prisma.sql`
      SELECT sp.tenant_id,
             sp.currency,
             COALESCE(SUM(sp.amount), 0) AS revenue
      FROM subscription_payments sp
      WHERE ${settledPaymentFilters(where)}
      GROUP BY sp.tenant_id, sp.currency
    `);
    const fx = await this.rateTable(grouped.map((g) => g.currency));

    const byTenant = new Map<string, CurrencyRevenueRow[]>();
    for (const group of grouped) {
      const tenantId = group.tenant_id;
      if (!tenantId) continue;
      const rows = byTenant.get(tenantId) ?? [];
      rows.push({
        currency: group.currency,
        // Raw NUMERIC values follow the same Decimal/string boundary as Prisma
        // aggregates; Number() is confined to this read-only display projection.
        revenue: Number(group.revenue ?? 0),
      });
      byTenant.set(tenantId, rows);
    }

    const converted = new Map<string, ConvertedRevenue>();
    for (const [tenantId, rows] of byTenant) {
      converted.set(tenantId, foldRevenueByCurrency(rows, fx));
    }
    return converted;
  }

  private toRows(
    grouped: Array<{ currency?: string | null; revenue: unknown }>,
  ): CurrencyRevenueRow[] {
    return grouped.map((g) => ({
      currency: g.currency ?? null,
      // payments.amount is Decimal(15,2), so the driver value may be a string.
      revenue: Number(g.revenue ?? 0),
    }));
  }
}
