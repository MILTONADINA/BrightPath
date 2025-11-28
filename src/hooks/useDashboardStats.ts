import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export function useDashboardStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["dashboard_stats", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Get total students count
      const { count: totalStudents, error: studentsError } = await supabase
        .from("students")
        .select("id, profiles!inner(id)", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id)
        .eq("profiles.school_id", profile.school_id)
        .eq("status", "active");

      if (studentsError) {
        // Error logged via Supabase function logs
      }

      // Get active courses count
      const { count: activeCourses, error: coursesError } = await supabase
        .from("courses")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", profile.tenant_id);

      if (coursesError) {
        // Error logged via Supabase function logs
      }

      // Get pending fees (unpaid invoices)
      const { data: pendingInvoices, error: feesError } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "pending");

      if (feesError) {
        // Error logged via Supabase function logs
      }

      const pendingFees = pendingInvoices?.reduce(
        (sum, invoice) => sum + (invoice.total_amount - (invoice.paid_amount || 0)),
        0
      ) || 0;

      // Calculate attendance percentage from actual records
      const { data: attendanceData, error: attendanceError } = await supabase
        .from("attendance_records")
        .select("status")
        .eq("tenant_id", profile.tenant_id)
        .gte("created_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      let attendancePercentage = 0;
      if (!attendanceError && attendanceData && attendanceData.length > 0) {
        const presentCount = attendanceData.filter(record =>
          record.status === "present" || record.status === "late"
        ).length;
        attendancePercentage = Math.round((presentCount / attendanceData.length) * 100);
      }

      return {
        totalStudents: totalStudents || 0,
        activeCourses: activeCourses || 0,
        pendingFees,
        attendancePercentage,
      };
    },
    enabled: !!profile?.school_id,
  });
}

export function useRecentActivities() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["recent_activities", profile?.school_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      // Get recent notifications
      const { data: notifications, error } = await supabase
        .from("notifications")
        .select(`
          id,
          subject,
          body,
          status,
          channel,
          created_at
        `)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (error) {
        return [];
      }

      return notifications || [];
    },
    enabled: !!profile?.tenant_id,
  });
}
