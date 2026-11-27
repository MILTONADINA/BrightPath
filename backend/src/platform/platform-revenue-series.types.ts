import { CurrencyBucket } from './platform-revenue-currency.helper';

/**
 * Response shapes for the platform revenue series endpoints.
 *
 * Extracted from platform-revenue-series.service.ts (at its 200-line cap) so
 * every revenue figure could carry the currency it is denominated in. Re-exported
 * from that service so existing importers are unaffected.
 */

/**
 * A single month-bucket of completed-payment revenue, denominated in `currency`.
 *
 * `revenue` was a bare SUM(payments.amount) across tenants billing in DIFFERENT
 * currencies (`payments.currency String? @default("KES")`), so a month with both
 * KES and NGN collections reported a total in no currency at all — and the
 * month-over-month new_revenue/churned_revenue delta computed from it was just
 * as meaningless.
 */
export interface MonthlyRevenueData {
  month: string;
  revenue: string;
  new_revenue: string;
  churned_revenue: string;
  /** Reporting currency `revenue` is denominated in. */
  currency: string;
  /** Native per-currency subtotals that make up the month. */
  byCurrency: CurrencyBucket[];
  /** True when more than one currency contributed to the month. */
  mixedCurrency: boolean;
  /** Currencies with no rate pair — excluded from `revenue`, never at parity. */
  unconvertedCurrencies: string[];
}

/**
 * Revenue + subscriber count grouped by subscription plan.
 * Page (RevenueChartsSection RevenuePlan) reads `name`/`tier`/`count`/`revenue`;
 * legacy `plan_name`/`plan_id`/`subscriber_count` retained for API-client typing.
 *
 * NOTE: these figures come from `plan_catalog.monthly_price_cents`, an `Int` with
 * NO currency column in the schema — so they are whatever currency the catalog is
 * priced in and are NOT converted here. They must not be added to the
 * payments-derived figures above.
 */
export interface RevenueByPlanData {
  name: string;
  tier: string;
  count: number;
  plan_name: string;
  plan_id: string;
  revenue: string;
  subscriber_count: number;
  percentage: number;
}

/**
 * Revenue + tenant count grouped by tenant country.
 * Page (RevenueChartsSection RevenueCountry) reads `country`/`count`/`revenue`;
 * legacy `country_code`/`tenant_count` retained for API-client typing.
 *
 * Countries bill in DIFFERENT currencies, so `percentage` (a country's share of
 * platform revenue) was arithmetic over unlike units: Nigeria's NGN total was
 * compared against Kenya's KES total as if the two were the same money.
 */
export interface RevenueByCountryData {
  country: string;
  count: number;
  country_code: string;
  revenue: string;
  tenant_count: number;
  percentage: number;
  /** Reporting currency `revenue` is denominated in. */
  currency: string;
  /** Native per-currency subtotals collected in this country. */
  byCurrency: CurrencyBucket[];
  /** Currencies with no rate pair — excluded from `revenue`, never at parity. */
  unconvertedCurrencies: string[];
}
