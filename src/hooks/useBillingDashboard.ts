import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { subDays, startOfMonth, endOfMonth } from "date-fns";

interface SubscriptionInvoice {
  id: string;
  tenant_id?: string;
  organization_id?: string;
  status: string;
  total_amount: number;
  paid_amount?: number;
  created_at: string;
  due_date?: string;
}

export function useBillingDashboard() {
  const { profile } = useAuth();

  // Dashboard stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["billing-dashboard-stats", profile?.tenant_id],
    queryFn: async () => {
      const { data: invoices, error } = await supabase
        .from("subscription_invoices")
        .select("*")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
        .limit(1000);

      if (error) throw error;

      const typedInvoices = (invoices || []) as SubscriptionInvoice[];
      const now = new Date();
      const thisMonthStart = startOfMonth(now);
      const thisMonthEnd = endOfMonth(now);

      const thisMonthInvoices = typedInvoices.filter((inv) => {
        const date = new Date(inv.created_at);
        return date >= thisMonthStart && date <= thisMonthEnd;
      });

      const totalRevenue = typedInvoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + (inv.total_amount || 0), 0);

      const thisMonthRevenue = thisMonthInvoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + (inv.total_amount || 0), 0);

      const pendingAmount = typedInvoices
        .filter((inv) => inv.status === "pending" || inv.status === "overdue")
        .reduce((sum, inv) => sum + ((inv.total_amount || 0) - (inv.paid_amount || 0)), 0);

      const overdueInvoices = typedInvoices.filter(
        (inv) => inv.status === "overdue"
      ).length;

      return {
        totalRevenue,
        thisMonthRevenue,
        pendingAmount,
        overdueInvoices,
        totalInvoices: typedInvoices.length,
        paidInvoices: typedInvoices.filter((inv) => inv.status === "paid").length,
      };
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Recent activity
  const { data: recentActivity } = useQuery({
    queryKey: ["billing-recent-activity", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_invoices")
        .select("*")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return (data || []) as SubscriptionInvoice[];
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Upcoming due dates
  const { data: upcomingDue } = useQuery({
    queryKey: ["billing-upcoming-due", profile?.tenant_id],
    queryFn: async () => {
      const sevenDaysFromNow = subDays(new Date(), -7);

      const { data, error } = await supabase
        .from("subscription_invoices")
        .select("*")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
        .eq("status", "pending")
        .lte("due_date", sevenDaysFromNow.toISOString())
        .order("due_date", { ascending: true })
        .limit(5);

      if (error) throw error;
      return (data || []) as SubscriptionInvoice[];
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  return {
    stats,
    recentActivity,
    upcomingDue,
    isLoading: statsLoading,
  };
}
