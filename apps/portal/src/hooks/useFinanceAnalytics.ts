import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import {
  fetchMRR,
  fetchMonthlyRevenueTrend,
  fetchPaymentAnalytics,
  type MRRData,
  type MonthlyRevenueTrend,
  type PaymentAnalytics,
} from "@/lib/api/financial";

/**
 * Revenue by month (last 12) for the Financial Analytics trend chart and
 * headline cards. Backed by /finance/analytics/monthly-revenue (tenant from JWT).
 */
export function useMonthlyRevenueTrend() {
  const { profile } = useAuth();

  return useQuery<MonthlyRevenueTrend[]>({
    queryKey: ["monthly-revenue-trend", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return fetchMonthlyRevenueTrend();
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * All-time payment analytics (collected / pending / overdue) for the Financial
 * Analytics overview cards. Backed by /finance/analytics/payments (tenant from JWT).
 */
export function usePaymentAnalyticsSummary() {
  const { profile } = useAuth();

  return useQuery<PaymentAnalytics | null>({
    queryKey: ["payment-analytics-summary", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return fetchPaymentAnalytics();
    },
    enabled: !!profile?.tenant_id,
  });
}

/** Completed-payment totals for the current and previous calendar months. */
export function useMonthlyCollectedRevenue() {
  const { profile } = useAuth();

  return useQuery<MRRData>({
    queryKey: ["monthly-collected-revenue", profile?.tenant_id],
    queryFn: fetchMRR,
    enabled: !!profile?.tenant_id,
  });
}
