import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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

      const results = await Promise.all(
        months.map(async (month) => {
          // @ts-ignore
          const { data, error } = await supabase
            .from("subscription_invoices")
            .select("total_amount")
            .eq("status", "paid")
            .gte("paid_at", month.start)
            .lte("paid_at", month.end)
            .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`);

          if (error) throw error;

          const revenue = data?.reduce(
            (sum, inv) => sum + (inv.total_amount || 0),
            0
          );

          return {
            month: month.label,
            revenue: revenue || 0,
          };
        })
      );

      return results;
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // MRR (Monthly Recurring Revenue)
  const { data: mrr } = useQuery({
    queryKey: ["subscription-mrr", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("plan_instances")
        .select("monthly_price, status")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
        .eq("status", "active");

      if (error) throw error;

      return data?.reduce((sum, plan) => sum + (plan.monthly_price || 0), 0) || 0;
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // ARR (Annual Recurring Revenue)
  const arr = mrr ? mrr * 12 : 0;

  // Average invoice amount
  const { data: avgInvoice } = useQuery({
    queryKey: ["subscription-avg-invoice", profile?.tenant_id],
    queryFn: async () => {
      // @ts-ignore
      const { data, error } = await supabase
        .from("subscription_invoices")
        .select("total_amount")
        .eq("status", "paid")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`);

      if (error) throw error;

      if (!data || data.length === 0) return 0;

      const total = data.reduce((sum, inv) => sum + (inv.total_amount || 0), 0);
      return total / data.length;
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Collection rate
  const { data: collectionRate } = useQuery({
    queryKey: ["subscription-collection-rate", profile?.tenant_id],
    queryFn: async () => {
      // @ts-ignore - subscription_invoices not in types yet
      const { data, error } = await supabase
        .from("subscription_invoices")
        .select("total_amount, paid_amount")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`);

      if (error) throw error;

      if (!data || data.length === 0) return 100;

      const totalInvoiced = (data as any[]).reduce(
        (sum: number, inv: any) => sum + (inv.total_amount || 0),
        0
      );
      const totalCollected = (data as any[]).reduce(
        (sum: number, inv: any) => sum + (inv.paid_amount || 0),
        0
      );

      return totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 100;
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Payment method distribution
  const { data: paymentMethods } = useQuery({
    queryKey: ["subscription-payment-methods", profile?.tenant_id],
    queryFn: async () => {
      // @ts-ignore - subscription_payments not in types yet
      const { data, error } = await supabase
        // @ts-ignore
        .from("subscription_payments")
        .select("payment_method, amount")
        .or(`subscription_invoice_id.in.(select id from subscription_invoices where tenant_id=${profile?.tenant_id} or organization_id in (select organization_id from org_users where user_id=${profile?.id}))`);

      if (error) throw error;

      const methodTotals = (data as any[] || []).reduce((acc: any, payment: any) => {
        const method = payment.payment_method || "unknown";
        acc[method] = (acc[method] || 0) + (payment.amount || 0);
        return acc;
      }, {});

      return Object.entries(methodTotals || {}).map(([method, amount]) => ({
        method,
        amount: amount as number,
      }));
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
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
