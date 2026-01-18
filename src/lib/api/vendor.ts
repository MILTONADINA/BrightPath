import { supabase } from '@/integrations/supabase/client';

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
  async fetchVendorMetrics(): Promise<SubscriptionMetrics> {
    const { data, error } = await supabase.rpc('get_vendor_metrics');

    if (error) throw error;
    return data as unknown as SubscriptionMetrics;
  }
};
