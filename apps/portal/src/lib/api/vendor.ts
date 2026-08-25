import { backendApi } from './backendApi';

export interface SubscriptionMetrics {
  totalTenants: number;
  activeTenants: number;
  totalRevenue: number;
  monthlyRecurringRevenue: number;
  churnRate: number | null;
  growthRate: number | null;
}

/** Raw snake_case shape returned by the backend GET /platform/metrics endpoint. */
interface PlatformMetricsResponse {
  total_tenants?: number;
  active_tenants?: number;
  total_revenue?: number;
  mrr?: number;
  churn_rate?: number | null;
  growth_rate?: number | null;
}

export const vendorService = {
  /**
   * Fetch vendor/platform metrics via backend API.
   * The backend returns snake_case keys; map them to the camelCase
   * SubscriptionMetrics shape the UI consumes.
   * Migrated from direct supabase.rpc('get_vendor_metrics').
   */
  async fetchVendorMetrics(): Promise<SubscriptionMetrics> {
    const { data } = await backendApi.get<PlatformMetricsResponse>('/platform/metrics');
    return {
      totalTenants: data.total_tenants ?? 0,
      activeTenants: data.active_tenants ?? 0,
      totalRevenue: data.total_revenue ?? 0,
      monthlyRecurringRevenue: data.mrr ?? 0,
      churnRate: data.churn_rate ?? null,
      growthRate: data.growth_rate ?? null,
    };
  },
};
