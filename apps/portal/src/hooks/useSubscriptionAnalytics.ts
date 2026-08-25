import { useQuery } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { calculateSubscriptionAnalytics } from "./subscription-analytics-calculator";
import { SUBSCRIPTION_LEDGER_CURRENCY } from "@/lib/platform-billing";
import { useTenantConfig } from "@/hooks/useTenantConfig";

export function useSubscriptionAnalytics() {
  const { profile } = useAuth();
  const tenantConfig = useTenantConfig();
  const accountingTimeZone = tenantConfig.config?.locale.timezone;

  const analyticsQuery = useQuery({
    queryKey: ["subscription-ledger-analytics", profile?.tenant_id, accountingTimeZone],
    queryFn: async () => {
      if (!accountingTimeZone) throw new Error("Tenant accounting timezone is unavailable");
      const [invoices, payments] = await Promise.all([
        financialApi.fetchSubscriptionInvoices(),
        financialApi.fetchSubscriptionPayments(),
      ]);
      return calculateSubscriptionAnalytics(
        Array.isArray(invoices) ? invoices : [],
        Array.isArray(payments) ? payments : [],
        accountingTimeZone,
      );
    },
    enabled: (!!profile?.tenant_id || !!profile?.id) && tenantConfig.availability === "ready",
  });

  return {
    revenueTrend: analyticsQuery.data?.revenueTrend,
    currentMonthCollections: analyticsQuery.data?.currentMonthCollections,
    totalCollections: analyticsQuery.data?.totalCollections ?? "0.00",
    avgInvoice: analyticsQuery.data?.avgInvoice,
    collectionRate: analyticsQuery.data?.collectionRate,
    paymentMethods: analyticsQuery.data?.paymentMethods,
    currency: analyticsQuery.data?.currency ?? SUBSCRIPTION_LEDGER_CURRENCY,
    error: tenantConfig.error ?? analyticsQuery.error,
    isLoading:
      tenantConfig.isLoading ||
      (tenantConfig.availability === "ready" && analyticsQuery.isPending),
  };
}

/**
 * Hook for platform churn analysis dashboard
 * Fetches subscription and tenant data for churn metrics
 */
export function useChurnAnalytics() {
  const { profile } = useAuth();

  const subscriptionsQuery = useQuery({
    queryKey: ["churn-subscriptions"],
    queryFn: async () => {
      return financialApi.fetchAllPlanInstances();
    },
    enabled: !!profile?.id,
  });

  const tenantsQuery = useQuery({
    queryKey: ["churn-tenants"],
    queryFn: async () => {
      return financialApi.fetchAllTenants();
    },
    enabled: !!profile?.id,
  });

  return {
    subscriptions: subscriptionsQuery.data,
    tenants: tenantsQuery.data,
    error: subscriptionsQuery.error ?? tenantsQuery.error,
    isLoading: subscriptionsQuery.isLoading || tenantsQuery.isLoading,
    retry: () =>
      Promise.all([subscriptionsQuery.refetch(), tenantsQuery.refetch()]),
  };
}
