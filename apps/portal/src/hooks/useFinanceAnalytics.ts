import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";
import {
  fetchMonthlyRevenueTrend,
  fetchPaymentAnalytics,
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
      try {
        return await fetchMonthlyRevenueTrend();
      } catch (error) {
        prodConsole.error("Failed to fetch monthly revenue trend:", error);
        return [];
      }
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
      try {
        return await fetchPaymentAnalytics();
      } catch (error) {
        prodConsole.error("Failed to fetch payment analytics:", error);
        return null;
      }
    },
    enabled: !!profile?.tenant_id,
  });
}
