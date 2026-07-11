import { useQuery } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { startOfMonth, endOfMonth } from "date-fns";

// Re-export types
export type { SubscriptionInvoice } from "@/lib/api/financial";

export function useBillingDashboard() {
  const { profile } = useAuth();

  // Dashboard stats with pagination
  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ["billing-dashboard-stats", profile?.tenant_id],
    queryFn: async () => {
      const allInvoices = await financialApi.fetchAllSubscriptionInvoices(
        profile?.tenant_id,
        profile?.id
      );

      const now = new Date();
      const thisMonthStart = startOfMonth(now);
      const thisMonthEnd = endOfMonth(now);

      // The subscription-invoice DTO exposes { amount, status, due_date,
      // paid_date } — NOT total_amount/created_at/paid_amount. Using the wrong
      // names made every revenue/pending figure compute to 0.
      const thisMonthInvoices = allInvoices.filter((inv) => {
        const date = new Date(inv.due_date);
        return date >= thisMonthStart && date <= thisMonthEnd;
      });

      const totalRevenue = allInvoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + (inv.amount || 0), 0);

      const thisMonthRevenue = thisMonthInvoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + (inv.amount || 0), 0);

      const pendingAmount = allInvoices
        .filter((inv) => inv.status === "pending" || inv.status === "overdue")
        .reduce((sum, inv) => sum + (inv.amount || 0), 0);

      const overdueInvoices = allInvoices.filter(
        (inv) => inv.status === "overdue"
      ).length;

      return {
        totalRevenue,
        thisMonthRevenue,
        pendingAmount,
        overdueInvoices,
        totalInvoices: allInvoices.length,
        paidInvoices: allInvoices.filter((inv) => inv.status === "paid").length,
      };
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Recent activity (limited, no pagination needed)
  const { data: recentActivity, error: activityError } = useQuery({
    queryKey: ["billing-recent-activity", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchRecentSubscriptionInvoices(
        profile?.tenant_id,
        profile?.id,
        10
      );
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Upcoming due dates (limited, no pagination needed)
  const { data: upcomingDue, error: upcomingError } = useQuery({
    queryKey: ["billing-upcoming-due", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchUpcomingDueInvoices(
        profile?.tenant_id,
        profile?.id,
        7,
        5
      );
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  return {
    stats,
    recentActivity,
    upcomingDue,
    isLoading: statsLoading,
    error: statsError ?? activityError ?? upcomingError,
  };
}
