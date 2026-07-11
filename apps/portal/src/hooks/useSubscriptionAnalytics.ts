import { useQuery } from "@tanstack/react-query";
import * as financialApi from "@/lib/api/financial";
import { useAuth } from "@/contexts/AuthContext";
import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";

export function useSubscriptionAnalytics() {
  const { profile } = useAuth();

  // Monthly revenue trend
  const revenueTrendQuery = useQuery({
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
  const revenueTrend = revenueTrendQuery.data;

  // MRR (Monthly Recurring Revenue) — backend returns
  // { current_mrr, previous_mrr, growth_percentage }; the dashboard needs the
  // numeric current MRR.
  const mrrQuery = useQuery({
    queryKey: ["subscription-mrr", profile?.tenant_id],
    queryFn: async () => {
      const res = await financialApi.fetchMRR(profile?.tenant_id);
      return Number(res?.current_mrr) || 0;
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });
  const mrr = mrrQuery.data;

  // ARR (Annual Recurring Revenue)
  const arr = mrr ? mrr * 12 : 0;

  // Average invoice amount — backend returns { average_amount, ... }.
  const avgInvoiceQuery = useQuery({
    queryKey: ["subscription-avg-invoice", profile?.tenant_id],
    queryFn: async () => {
      const res = await financialApi.fetchAvgInvoice(profile?.tenant_id);
      return Number(res?.average_amount) || 0;
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });
  const avgInvoice = avgInvoiceQuery.data;

  // Collection rate — backend returns { collection_rate, ... }; the dashboard
  // calls .toFixed() on this, so it must be a plain number (not the object).
  const collectionRateQuery = useQuery({
    queryKey: ["subscription-collection-rate", profile?.tenant_id],
    queryFn: async () => {
      const res = await financialApi.fetchCollectionRate(profile?.tenant_id);
      return Number(res?.collection_rate) || 0;
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });
  const collectionRate = collectionRateQuery.data;

  // Fetch invoices first to get IDs for payment method distribution
  const { data: invoices } = useQuery({
    queryKey: ["subscription-invoices-for-analytics", profile?.tenant_id],
    queryFn: async () => {
      return financialApi.fetchSubscriptionInvoices(profile?.tenant_id, profile?.id);
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Payment method distribution — backend returns
  // { method, count, total_amount, percentage }; the dashboard reads `amount`.
  const { data: paymentMethods } = useQuery({
    queryKey: ["subscription-payment-methods", profile?.tenant_id, invoices?.map(i => i.id)],
    queryFn: async () => {
      const invoiceIds = invoices?.map((inv) => inv.id) || [];
      const rows = await financialApi.fetchPaymentMethodDistribution(profile?.tenant_id, invoiceIds);
      return (Array.isArray(rows) ? rows : []).map((r) => ({
        method: r.method,
        amount: Number(r.total_amount) || 0,
      }));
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
    error:
      mrrQuery.error ??
      avgInvoiceQuery.error ??
      collectionRateQuery.error ??
      revenueTrendQuery.error,
    isLoading: mrrQuery.isPending,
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
