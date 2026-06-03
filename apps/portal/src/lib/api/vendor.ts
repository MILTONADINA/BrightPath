import { backendApi } from './backendApi';

export interface SubscriptionMetrics {
  totalTenants: number;
  activeTenants: number;
  totalRevenue: number;
  monthlyRecurringRevenue: number;
  churnRate: number;
  growthRate: number;
  planBreakdown: { plan: string; count: number; revenue: number }[];
  revenueByMonth: { month: string; revenue: number }[];
}

export const vendorService = {
  /**
   * Fetch vendor/platform metrics via backend API
   * Migrated from direct supabase.rpc('get_vendor_metrics')
   */
  async fetchVendorMetrics(): Promise<SubscriptionMetrics> {
    const { data } = await backendApi.get<SubscriptionMetrics>('/platform/metrics');
    return data;
  }
};
