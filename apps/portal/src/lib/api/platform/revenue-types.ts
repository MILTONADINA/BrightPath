/**
 * Platform API — Revenue response types.
 *
 * Split out of `revenue.ts` to stay within the portal file-size budget.
 * Field names mirror the backend platform-revenue services exactly. The
 * dashboard/chart components read the human-friendly fields (`name`, `count`,
 * `monthlyRevenue`, …); the legacy/aggregate fields (`plan_id`, `tenant_count`,
 * `percentage`, …) are kept for backwards compatibility with other consumers.
 */

export interface MrrData {
  current_mrr: number;
  previous_mrr: number;
  growth_rate: number;
  projected_arr: number;
}

export interface MonthlyRevenueData {
  month: string;
  revenue: number;
  new_revenue: number;
  churned_revenue: number;
}

export interface RevenueByPlanData {
  name: string;
  tier: string;
  count: number;
  revenue: number;
  plan_name: string;
  plan_id: string;
  subscriber_count: number;
  percentage: number;
}

export interface RevenueByCountryData {
  country: string;
  count: number;
  revenue: number;
  country_code: string;
  tenant_count: number;
  percentage: number;
}

export interface TopTenantData {
  id: string;
  name: string;
  country: string;
  level: string;
  monthlyRevenue: number;
  tenant_id: string;
  tenant_name: string;
  revenue: number;
  plan: string;
  joined_date: string;
}

export interface OutstandingData {
  tenant_id: string;
  tenant_name: string;
  amount: number;
  due_date: string;
  days_overdue: number;
  invoice_count: number;
}
