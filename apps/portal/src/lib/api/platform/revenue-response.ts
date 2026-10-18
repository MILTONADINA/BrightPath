import type {
  MrrData,
  MonthlyRevenueData,
  OutstandingData,
  RevenueByCountryData,
  RevenueByPlanData,
  TopTenantData,
} from './revenue-types';
import {
  requireArray,
  requireCurrencyBuckets,
  requireExactWireMoney,
  requireRecord,
} from './exact-response';

function normalizeRows<T>(
  value: unknown,
  field: string,
  normalize: (row: Record<string, unknown>, field: string) => T,
): T[] {
  return requireArray(value, field).map((item, index) =>
    normalize(requireRecord(item, `${field}[${index}]`), `${field}[${index}]`),
  );
}

export function normalizeMrrData(value: unknown): MrrData {
  const row = requireRecord(value, 'platform MRR response');
  return {
    ...row,
    current_mrr: requireExactWireMoney(row.current_mrr, 'current_mrr'),
    previous_mrr: requireExactWireMoney(row.previous_mrr, 'previous_mrr'),
    projected_arr: requireExactWireMoney(row.projected_arr, 'projected_arr'),
  } as unknown as MrrData;
}

export function normalizeMonthlyRevenue(value: unknown): MonthlyRevenueData[] {
  return normalizeRows(value, 'monthly revenue response', (row, field) => ({
    ...row,
    revenue: requireExactWireMoney(row.revenue, `${field}.revenue`),
    new_revenue: requireExactWireMoney(
      row.new_revenue,
      `${field}.new_revenue`,
    ),
    churned_revenue: requireExactWireMoney(
      row.churned_revenue,
      `${field}.churned_revenue`,
    ),
    byCurrency: requireCurrencyBuckets(row.byCurrency, `${field}.byCurrency`),
  })) as MonthlyRevenueData[];
}

export function normalizeRevenueByPlan(value: unknown): RevenueByPlanData[] {
  return normalizeRows(value, 'revenue-by-plan response', (row, field) => ({
    ...row,
    revenue: requireExactWireMoney(row.revenue, `${field}.revenue`),
  })) as RevenueByPlanData[];
}

export function normalizeRevenueByCountry(
  value: unknown,
): RevenueByCountryData[] {
  return normalizeRows(value, 'revenue-by-country response', (row, field) => ({
    ...row,
    revenue: requireExactWireMoney(row.revenue, `${field}.revenue`),
    byCurrency: requireCurrencyBuckets(row.byCurrency, `${field}.byCurrency`),
  })) as RevenueByCountryData[];
}

export function normalizeTopTenants(value: unknown): TopTenantData[] {
  return normalizeRows(value, 'top-tenants response', (row, field) => ({
    ...row,
    monthlyRevenue: requireExactWireMoney(
      row.monthlyRevenue,
      `${field}.monthlyRevenue`,
    ),
    revenue: requireExactWireMoney(row.revenue, `${field}.revenue`),
    byCurrency: requireCurrencyBuckets(row.byCurrency, `${field}.byCurrency`),
  })) as TopTenantData[];
}

export function normalizeOutstanding(value: unknown): OutstandingData[] {
  return normalizeRows(value, 'outstanding response', (row, field) => ({
    ...row,
    amount: requireExactWireMoney(row.amount, `${field}.amount`),
    byCurrency: requireCurrencyBuckets(row.byCurrency, `${field}.byCurrency`),
  })) as OutstandingData[];
}
