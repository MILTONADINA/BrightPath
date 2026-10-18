import { Prisma } from '@prisma/client';
import { exactDecimal, fixedMoney } from './revenue-math.util';

/**
 * The single currency every platform-wide revenue figure is reported in.
 *
 * Why this exists: the platform dashboards used to SUM `payments.amount` across
 * every tenant with no currency dimension at all. `payments.currency` is
 * `String? @default("KES") @db.VarChar(3)` and `tenants.currency` is
 * `String @default("KES") @db.VarChar(3)` (backend/prisma/schema.prisma), and
 * tenants really are created in other currencies (platform-tenants.service.ts
 * takes `input.currency`; the organization reference controller offers
 * KES/UGX/TZS/RWF/ETB/NGN/GHS/ZAR). So a Kenyan school collecting 500,000 KES
 * (~USD 3,850) and a Nigerian school collecting 500,000 NGN (~USD 320) produced
 * `revenueThisMonth: 1000000` — a number in no currency at all — and the
 * top-tenants table ranked both at 500000, i.e. it presented the school that
 * took ~USD 320 as EQUAL to the one that took ~USD 3,850.
 *
 * Why KES and not USD (the platform-billing currency):
 *  - These rows are SCHOOL collections from parents (model `payments`, default
 *    KES), not BrightPath's own subscription invoices (`subscription_invoices`,
 *    default USD). Same column name, different model, different default.
 *  - Every portal consumer already LABELS these figures KES
 *    (PlatformRevenueDashboard renders `KES {monthlyRevenue}`,
 *    TenantAnalyticsComparison renders `KES {revenue}`, and formatCurrency()
 *    defaults to KES). Reporting in KES makes those labels true instead of
 *    accidentally true for Kenyan tenants and a ~130x lie for everyone else.
 *  - KES→KES needs no `currency_rates` row, so the majority-currency figures
 *    stay exactly as accurate as they are today even though currency_rates is
 *    empty in this deployment; only genuinely foreign money needs a rate, and a
 *    missing rate is SURFACED (see `unconvertedCurrencies`) rather than guessed.
 */
export const PLATFORM_REPORTING_CURRENCY = 'KES';

/** A revenue subtotal in the currency it was actually collected in. */
export interface CurrencyBucket {
  currency: string;
  /** Exact fixed-scale native-currency subtotal. */
  revenue: string;
}

/**
 * A revenue total that knows what currency it is in, what it was made of, and
 * what it had to leave out.
 */
export interface ConvertedRevenue {
  /**
   * Total denominated in `currency`. EXCLUDES any bucket whose currency has no
   * rate (those are listed in `unconvertedCurrencies`) — the one thing we must
   * never do is treat 1 NGN as 1 KES to keep a tidy scalar.
   */
  revenue: string;
  /** The reporting currency `revenue` is denominated in. */
  currency: string;
  /** Untouched native subtotals, one per collected currency, sorted by code. */
  byCurrency: CurrencyBucket[];
  /** True when more than one currency contributed — the scalar is a conversion. */
  mixedCurrency: boolean;
  /**
   * Currencies dropped from `revenue` because `currency_rates` has no usable
   * pair. Non-empty means the headline figure is INCOMPLETE and the UI must say
   * so; it is never silently folded in at parity.
   */
  unconvertedCurrencies: string[];
}

/** Rate lookup into the reporting currency, built by PlatformRevenueFxService. */
export interface FxRates {
  /** Reporting currency all conversions target. */
  currency: string;
  /**
   * Multiplier from `from` into `currency`, or null when no rate pair exists.
   * A null MUST propagate as "unconverted"; callers must not default it to 1.
   */
  rate(from: string | null): Prisma.Decimal | null;
}

/** One native-currency subtotal fed into the fold. */
export interface CurrencyRevenueRow {
  currency: string | null;
  revenue: unknown;
}

/**
 * A NULL currency column means "the column default", and that default is KES
 * (schema.prisma model payments: `currency String? @default("KES")`). Legacy
 * rows written before the column existed are therefore KES, not "unknown" —
 * folding them into their own bucket would wrongly flag every historic tenant
 * as mixed-currency.
 */
export function normaliseCurrency(currency: string | null | undefined): string {
  return (currency || PLATFORM_REPORTING_CURRENCY).toUpperCase();
}

/** Sums native subtotals per currency, then converts what it can. */
export function foldRevenueByCurrency(
  rows: CurrencyRevenueRow[],
  fx: FxRates,
): ConvertedRevenue {
  const native = new Map<string, Prisma.Decimal>();
  for (const row of rows) {
    const currency = normaliseCurrency(row.currency);
    native.set(
      currency,
      (native.get(currency) ?? new Prisma.Decimal(0)).plus(
        exactDecimal(row.revenue),
      ),
    );
  }

  const byCurrency: CurrencyBucket[] = [];
  const unconvertedCurrencies: string[] = [];
  let total = new Prisma.Decimal(0);
  for (const [currency, revenue] of [...native.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    byCurrency.push({ currency, revenue: fixedMoney(revenue) });
    const rate = fx.rate(currency);
    if (rate === null) {
      unconvertedCurrencies.push(currency);
      continue;
    }
    total = total.plus(revenue.times(rate));
  }

  return {
    revenue: fixedMoney(total),
    currency: fx.currency,
    byCurrency,
    mixedCurrency: byCurrency.length > 1,
    unconvertedCurrencies,
  };
}

/** A zero total that still declares its reporting currency. */
export function emptyConvertedRevenue(
  currency: string = PLATFORM_REPORTING_CURRENCY,
): ConvertedRevenue {
  return {
    revenue: '0.00',
    currency,
    byCurrency: [],
    mixedCurrency: false,
    unconvertedCurrencies: [],
  };
}

/**
 * Rolls several already-converted totals into one (e.g. the tenants of a
 * country). Native buckets are merged by code and unconverted currencies are
 * unioned, so a group containing ONE unconvertible tenant still reports the
 * gap instead of quietly under-reporting the group.
 */
export function mergeConvertedRevenue(
  parts: ConvertedRevenue[],
  currency: string = PLATFORM_REPORTING_CURRENCY,
): ConvertedRevenue {
  const native = new Map<string, Prisma.Decimal>();
  const unconverted = new Set<string>();
  let total = new Prisma.Decimal(0);
  for (const part of parts) {
    total = total.plus(exactDecimal(part.revenue));
    for (const bucket of part.byCurrency) {
      native.set(
        bucket.currency,
        (native.get(bucket.currency) ?? new Prisma.Decimal(0)).plus(
          exactDecimal(bucket.revenue),
        ),
      );
    }
    for (const code of part.unconvertedCurrencies) unconverted.add(code);
  }
  const byCurrency = [...native.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([code, revenue]) => ({
      currency: code,
      revenue: fixedMoney(revenue),
    }));
  return {
    revenue: fixedMoney(total),
    currency: parts[0]?.currency ?? currency,
    byCurrency,
    mixedCurrency: byCurrency.length > 1,
    unconvertedCurrencies: [...unconverted].sort(),
  };
}

/** One month of the platform revenue series, in the reporting currency. */
export interface MonthlyCurrencyRevenue extends ConvertedRevenue {
  month: string;
  new_revenue: string;
  churned_revenue: string;
}

/** A completed payment as the revenue series reads it. */
export interface SeriesPaymentRow {
  amount: unknown;
  payment_date: Date;
  currency: string | null;
}

/**
 * Buckets payments into `months` (ordered `YYYY-MM` keys) converting each
 * month's native subtotals into the reporting currency.
 *
 * `new_revenue`/`churned_revenue` are the month-over-month delta, which is only
 * meaningful once every bucket is in the SAME currency — previously a tenant
 * switching from KES to NGN collections could show "new revenue" purely from
 * the arithmetic of adding unlike units.
 */
export function foldMonthlyRevenue(
  payments: SeriesPaymentRow[],
  months: string[],
  fx: FxRates,
  monthKeyOf: (d: Date) => string,
): MonthlyCurrencyRevenue[] {
  const buckets = new Map<string, CurrencyRevenueRow[]>();
  for (const month of months) buckets.set(month, []);
  for (const payment of payments) {
    const rows = buckets.get(monthKeyOf(payment.payment_date));
    if (!rows) continue;
    rows.push({
      currency: payment.currency,
      revenue: payment.amount ?? 0,
    });
  }

  let previous = new Prisma.Decimal(0);
  return [...buckets.entries()].map(([month, rows]) => {
    const folded = foldRevenueByCurrency(rows, fx);
    const current = exactDecimal(folded.revenue);
    const delta = current.minus(previous);
    previous = current;
    return {
      month,
      ...folded,
      new_revenue: fixedMoney(delta.gt(0) ? delta : 0),
      churned_revenue: fixedMoney(delta.lt(0) ? delta.abs() : 0),
    };
  });
}
