import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { subDays, startOfMonth, endOfMonth } from "date-fns";

export function useBillingDashboard() {
  const { profile } = useAuth();

  // Dashboard stats
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["billing-dashboard-stats", profile?.tenant_id],
    queryFn: async () => {
      // @ts-ignore
      const { data: invoices, error } = await supabase
        .from("subscription_invoices")
        .select("*")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`);

      if (error) throw error;

      const now = new Date();
      const thisMonthStart = startOfMonth(now);
      const thisMonthEnd = endOfMonth(now);

      const thisMonthInvoices = (invoices as any[]).filter((inv: any) => {
        const date = new Date(inv.created_at);
        return date >= thisMonthStart && date <= thisMonthEnd;
      });

      const totalRevenue = (invoices as any[])
        .filter((inv: any) => inv.status === "paid")
        .reduce((sum, inv) => sum + (inv.total_amount || 0), 0);

      const thisMonthRevenue = thisMonthInvoices
        .filter((inv: any) => inv.status === "paid")
        .reduce((sum, inv) => sum + (inv.total_amount || 0), 0);

      const pendingAmount = (invoices as any[])
        .filter((inv: any) => inv.status === "pending" || inv.status === "overdue")
        .reduce((sum, inv) => sum + ((inv.total_amount || 0) - (inv.paid_amount || 0)), 0);

      const overdueInvoices = (invoices as any[]).filter(
        (inv: any) => inv.status === "overdue"
      ).length;

      return {
        totalRevenue,
        thisMonthRevenue,
        pendingAmount,
        overdueInvoices,
        totalInvoices: (invoices as any[]).length,
        paidInvoices: (invoices as any[]).filter((inv: any) => inv.status === "paid").length,
      };
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Recent activity
  const { data: recentActivity } = useQuery({
    queryKey: ["billing-recent-activity", profile?.tenant_id],
    queryFn: async () => {
      // @ts-ignore
      const { data, error } = await supabase
        .from("subscription_invoices")
        .select("*")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data as any[];
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Upcoming due dates
  const { data: upcomingDue } = useQuery({
    queryKey: ["billing-upcoming-due", profile?.tenant_id],
    queryFn: async () => {
      const sevenDaysFromNow = subDays(new Date(), -7);

      // @ts-ignore
      const { data, error } = await supabase
        .from("subscription_invoices")
        .select("*")
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
        .eq("status", "pending")
        .lte("due_date", sevenDaysFromNow.toISOString())
        .order("due_date", { ascending: true })
        .limit(5);

      if (error) throw error;
      return data as any[];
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
