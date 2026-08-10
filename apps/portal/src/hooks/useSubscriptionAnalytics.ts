import { useQuery } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { calculateSubscriptionAnalytics } from "./subscription-analytics-calculator";
import { SUBSCRIPTION_LEDGER_CURRENCY } from "@/lib/platform-billing";

export function useSubscriptionAnalytics() {
  const { profile } = useAuth();

  const analyticsQuery = useQuery({
    queryKey: ["subscription-ledger-analytics", profile?.tenant_id],
    queryFn: async () => {
      const [invoices, payments] = await Promise.all([
        financialApi.fetchSubscriptionInvoices(),
        financialApi.fetchSubscriptionPayments(),
      ]);
      return calculateSubscriptionAnalytics(
        Array.isArray(invoices) ? invoices : [],
        Array.isArray(payments) ? payments : [],
      );
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  return {
    revenueTrend: analyticsQuery.data?.revenueTrend,
    currentMonthCollections: analyticsQuery.data?.currentMonthCollections,
    totalCollections: analyticsQuery.data?.totalCollections ?? 0,
    avgInvoice: analyticsQuery.data?.avgInvoice,
    collectionRate: analyticsQuery.data?.collectionRate,
    paymentMethods: analyticsQuery.data?.paymentMethods,
    currency: analyticsQuery.data?.currency ?? SUBSCRIPTION_LEDGER_CURRENCY,
    error: analyticsQuery.error,
    isLoading: analyticsQuery.isPending,
  };
}

/**
 * Hook for platform churn analysis dashboard
 * Fetches subscription and tenant data for churn metrics
 */
export function useChurnAnalytics() {
  const { profile } = useAuth();

  const { data: subscriptions, isLoading: subsLoading } = useQuery({
    queryKey: ["churn-subscriptions"],
    queryFn: async () => {
      return financialApi.fetchAllPlanInstances();
    },
    enabled: !!profile?.id,
  });

  const { data: tenants, isLoading: tenantsLoading } = useQuery({
    queryKey: ["churn-tenants"],
    queryFn: async () => {
      return financialApi.fetchAllTenants();
    },
    enabled: !!profile?.id,
  });

  return {
    subscriptions,
    tenants,
    isLoading: subsLoading || tenantsLoading,
  };
}
