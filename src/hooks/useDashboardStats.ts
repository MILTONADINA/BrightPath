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
        .select("profile_id!inner(school_id)", { count: "exact", head: true })
        .eq("profile_id.school_id", profile.school_id)
        .eq("status", "active");

      if (studentsError) console.error("Error fetching students:", studentsError);

      // Get active courses count
      const { count: activeCourses, error: coursesError } = await supabase
        .from("courses")
        .select("id", { count: "exact", head: true });

      if (coursesError) console.error("Error fetching courses:", coursesError);

      // Get pending fees (unpaid invoices)
      const { data: pendingInvoices, error: feesError } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount")
        .eq("status", "pending");

      if (feesError) console.error("Error fetching fees:", feesError);

      const pendingFees = pendingInvoices?.reduce(
        (sum, invoice) => sum + (invoice.total_amount - (invoice.paid_amount || 0)),
        0
      ) || 0;

      // Calculate attendance percentage (mock for now - needs attendance records)
      const attendancePercentage = 94; // TODO: Calculate from attendance_records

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
        .select("*")
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (error) {
        console.error("Error fetching activities:", error);
        return [];
      }

      return notifications || [];
    },
    enabled: !!profile?.tenant_id,
  });
}
