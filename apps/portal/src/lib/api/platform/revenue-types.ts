/**
 * Platform API — Revenue response types.
 *
 * Split out of `revenue.ts` to stay within the portal file-size budget.
 * Field names mirror the backend platform-revenue services exactly. The
 * dashboard/chart components read the human-friendly fields (`name`, `count`,
 * `monthlyRevenue`, …); the legacy/aggregate fields (`plan_id`, `tenant_count`,
 * `percentage`, …) are kept for backwards compatibility with other consumers.
 */

/**
 * A revenue subtotal in the currency it was actually collected in.
 * Platform figures span tenants that bill in different currencies
 * (KES/UGX/TZS/RWF/ETB/NGN/GHS/ZAR), so every total now travels with its
 * currency plus the native buckets it was built from.
 */
export interface CurrencyBucket {
  currency: string;
  revenue: string;
}

export interface MrrData {
  current_mrr: string;
  previous_mrr: string;
  /** Currency `previous_mrr` (last month's collected payments) is denominated in. */
  previous_mrr_currency?: string;
  /** Currencies with no rate — excluded from `previous_mrr`, never at parity. */
  previous_mrr_unconverted_currencies?: string[];
  growth_rate: number;
  projected_arr: string;
}

export interface MonthlyRevenueData {
  month: string;
  revenue: string;
  new_revenue: string;
  churned_revenue: string;
  /** Reporting currency `revenue` is denominated in. */
  currency?: string;
  byCurrency?: CurrencyBucket[];
  mixedCurrency?: boolean;
  unconvertedCurrencies?: string[];
}

export interface RevenueByPlanData {
  name: string;
  tier: string;
  count: number;
  revenue: string;
  plan_name: string;
  plan_id: string;
  subscriber_count: number;
  percentage: number;
}

export interface RevenueByCountryData {
  country: string;
  count: number;
  revenue: string;
  country_code: string;
  tenant_count: number;
  percentage: number;
  /** Reporting currency `revenue` is denominated in. */
  currency?: string;
  byCurrency?: CurrencyBucket[];
  unconvertedCurrencies?: string[];
}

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
  /**
   * Reporting currency `monthlyRevenue`/`revenue` are converted to. The table
   * used to hardcode "KES", which mislabelled every non-Kenyan tenant's total.
   */
  currency?: string;
  byCurrency?: CurrencyBucket[];
  /** Collected currencies with no rate — excluded from the ranked figure. */
  unconvertedCurrencies?: string[];
}

export interface OutstandingData {
  tenant_id: string;
  tenant_name: string;
  amount: string;
  /** Currency `amount` is denominated in after any server-side conversion. */
  currency: string;
  byCurrency: CurrencyBucket[];
  mixedCurrency: boolean;
  /** Native currencies excluded because the server had no matching FX rate. */
  unconvertedCurrencies: string[];
  due_date: string;
  days_overdue: number;
  invoice_count: number;
}
