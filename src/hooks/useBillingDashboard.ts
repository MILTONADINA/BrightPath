import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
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

  // Dashboard stats with pagination
  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["billing-dashboard-stats", profile?.tenant_id],
    queryFn: async () => {
      // Fetch all invoices with pagination
      let allInvoices: unknown[] = [];
      let from = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data: invoices, error } = await supabase
          .from("subscription_invoices")
          .select(`
            id,
            tenant_id,
            organization_id,
            plan_instance_id,
            invoice_number,
            billing_period_start,
            billing_period_end,
            total_amount,
            paid_amount,
            status,
            due_date,
            paid_at,
            created_at,
            updated_at
          `)
          .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
          .range(from, from + pageSize - 1)
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (invoices) {
          allInvoices = [...allInvoices, ...invoices];
          hasMore = invoices.length === pageSize;
          from += pageSize;
        } else {
          hasMore = false;
        }
      }

      const typedInvoices = allInvoices;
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

  // Recent activity (limited, no pagination needed)
  const { data: recentActivity } = useQuery({
    queryKey: ["billing-recent-activity", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subscription_invoices")
        .select(`
          id,
          invoice_number,
          total_amount,
          paid_amount,
          status,
          due_date,
          created_at
        `)
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
        .order("created_at", { ascending: false })
        .range(0, 9); // Get 10 records

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.tenant_id || !!profile?.id,
  });

  // Upcoming due dates (limited, no pagination needed)
  const { data: upcomingDue } = useQuery({
    queryKey: ["billing-upcoming-due", profile?.tenant_id],
    queryFn: async () => {
      const sevenDaysFromNow = subDays(new Date(), -7);

      const { data, error } = await supabase
        .from("subscription_invoices")
        .select(`
          id,
          invoice_number,
          total_amount,
          paid_amount,
          status,
          due_date,
          created_at
        `)
        .or(`tenant_id.eq.${profile?.tenant_id},organization_id.in.(select organization_id from org_users where user_id=${profile?.id})`)
        .eq("status", "pending")
        .lte("due_date", sevenDaysFromNow.toISOString())
        .order("due_date", { ascending: true })
        .range(0, 4); // Get 5 records

      if (error) throw error;
      return data || [];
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
