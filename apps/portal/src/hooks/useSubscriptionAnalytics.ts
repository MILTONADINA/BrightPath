import { useQuery } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";

export function useSubscriptionAnalytics() {
  const { profile } = useAuth();

  // Monthly revenue trend
  const { data: revenueTrend } = useQuery({
    queryKey: ["subscription-revenue-trend", profile?.tenant_id],
    queryFn: async () => {
      const months = Array.from({ length: 6 }, (_, i) => {
        const date = subMonths(new Date(), 5 - i);
        return {
          start: startOfMonth(date).toISOString(),
          end: endOfMonth(date).toISOString(),
          label: format(date, "MMM"),
        };
      });

      return financialApi.fetchMonthlyRevenueTrend(
        profile?.tenant_id,
        profile?.id,
        months
      );
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // MRR (Monthly Recurring Revenue)
  const { data: mrr } = useQuery({
    queryKey: ["subscription-mrr", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchMRR(profile?.tenant_id);
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // ARR (Annual Recurring Revenue)
  const arr = mrr ? mrr * 12 : 0;

  // Average invoice amount
  const { data: avgInvoice } = useQuery({
    queryKey: ["subscription-avg-invoice", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchAvgInvoice(profile?.tenant_id);
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Collection rate
  const { data: collectionRate } = useQuery({
    queryKey: ["subscription-collection-rate", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchCollectionRate(profile?.tenant_id);
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Fetch invoices first to get IDs for payment method distribution
  const { data: invoices } = useQuery({
    queryKey: ["subscription-invoices-for-analytics", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchSubscriptionInvoices(profile?.tenant_id, profile?.id);
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Payment method distribution
  const { data: paymentMethods } = useQuery({
    queryKey: ["subscription-payment-methods", profile?.tenant_id, invoices?.map(i => i.id)],
    queryFn: async () => {
      const invoiceIds = invoices?.map((inv) => inv.id) || [];
      return financialApi.fetchPaymentMethodDistribution(profile?.tenant_id, invoiceIds);
    },
    enabled: (!!profile?.tenant_id || !!profile?.id) && !!invoices,
  });

  return {
    revenueTrend,
    mrr,
    arr,
    avgInvoice,
    collectionRate,
    paymentMethods,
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
