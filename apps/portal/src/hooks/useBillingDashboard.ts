import { useQuery } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";

import type { SubscriptionInvoice } from "@/lib/api/financial";

// Re-export types
export type { SubscriptionInvoice };

/**
 * A row from /finance/subscription-invoices/{all,recent,upcoming}. The backend
 * projection (invoiceDto in finance-subscriptions.service.ts) also returns the
 * invoice number and denomination, which the shared SubscriptionInvoice
 * interface predates. The number remains optional for older deployments, while
 * currency is required because the current backend normalizes a null database
 * value to the platform USD default.
 */
export type BillingInvoice = Omit<SubscriptionInvoice, "status"> & {
  invoice_number?: string;
  currency: string;
  status: SubscriptionInvoice["status"] | "partial" | "refunded";
};

export function useBillingDashboard() {
  const { profile } = useAuth();

  // Dashboard stats with pagination
  const statsQuery = useQuery({
    queryKey: ["billing-dashboard-stats", profile?.tenant_id],
    // Ledger-wide totals belong in a tenant-scoped database aggregate. The
    // prior implementation reduced two capped list responses in the browser.
    queryFn: financialApi.fetchSubscriptionBillingSummary,
    enabled: !!profile?.tenant_id || !!profile?.id,
  });
  const { data: stats, isLoading: statsLoading, error: statsError } = statsQuery;

  // Recent activity (limited, no pagination needed)
  const activityQuery = useQuery({
    queryKey: ["billing-recent-activity", profile?.tenant_id],
    queryFn: async (): Promise<BillingInvoice[]> => {
      return (await financialApi.fetchRecentSubscriptionInvoices(10)) as BillingInvoice[];
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });
  const { data: recentActivity, error: activityError } = activityQuery;

  // Upcoming due dates (limited, no pagination needed)
  const upcomingQuery = useQuery({
    queryKey: ["billing-upcoming-due", profile?.tenant_id],
    queryFn: async (): Promise<BillingInvoice[]> => {
      // 7 = the "Due in next 7 days" window the card advertises.
      return (await financialApi.fetchUpcomingDueInvoices(7)) as BillingInvoice[];
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });
  const { data: upcomingDue, error: upcomingError } = upcomingQuery;

  return {
    stats,
    recentActivity,
    upcomingDue,
    isLoading: statsLoading,
    error: statsError ?? activityError ?? upcomingError,
    retry: () => {
      void Promise.all([
        statsQuery.refetch(),
        activityQuery.refetch(),
        upcomingQuery.refetch(),
      ]);
    },
  };
}
