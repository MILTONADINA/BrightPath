import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { getConfig } from "@/lib/config";

export function useDashboardOverview() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["dashboard-overview", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Parallel queries for efficiency - all filtered by tenant_id
      const [
        studentsResult,
        invoicesResult,
        attendanceResult,
        assessmentsResult,
      ] = await Promise.all([
        supabase
          .from("students")
          .select("id, status, profiles!inner(tenant_id)", { count: "exact" })
          .eq("profiles.tenant_id", profile.tenant_id),
        supabase
          .from("invoices")
          .select("total_amount, paid_amount, status")
          .eq("tenant_id", profile.tenant_id),
        supabase
          .from("attendance_records")
          .select("status")
          .eq("tenant_id", profile.tenant_id),
        supabase
          .from("assessments")
          .select("status")
          .eq("tenant_id", profile.tenant_id),
      ]);

      const activeStudents = studentsResult.data?.filter(s => s.status === "active").length || 0;
      const totalStudents = studentsResult.count || 0;

      const totalInvoiced = (invoicesResult.data || []).reduce(
        (sum, inv) => {
          const amount = Number(inv?.total_amount || 0);
          return sum + (isNaN(amount) ? 0 : amount);
        },
        0
      );

      const totalCollected = (invoicesResult.data || []).reduce(
        (sum, inv) => {
          const amount = Number(inv?.paid_amount || 0);
          return sum + (isNaN(amount) ? 0 : amount);
        },
        0
      );

      const pendingInvoices = (invoicesResult.data || []).filter(
        inv => inv?.status === "pending"
      ).length;

      const overdueInvoices = (invoicesResult.data || []).filter(
        inv => inv?.status === "overdue"
      ).length;

      const totalAttendance = (attendanceResult.data || []).length;
      const presentCount = (attendanceResult.data || []).filter(
        a => a?.status === "present"
      ).length;

      const attendanceRate = totalAttendance > 0
        ? (presentCount / totalAttendance) * 100
        : 0;

      const draftAssessments = (assessmentsResult.data || []).filter(
        a => a?.status === "draft"
      ).length;

      const verifiedAssessments = assessmentsResult.data?.filter(
        a => a.status === "verified"
      ).length || 0;

      return {
        students: {
          total: totalStudents,
          active: activeStudents,
        },
        finances: {
          totalInvoiced,
          totalCollected,
          outstanding: totalInvoiced - totalCollected,
          collectionRate: totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0,
          pendingInvoices,
          overdueInvoices,
        },
        attendance: {
          totalSessions: totalAttendance,
          presentCount,
          attendanceRate,
        },
        assessments: {
          draft: draftAssessments,
          verified: verifiedAssessments,
          total: assessmentsResult.data?.length || 0,
        },
      };
    },
    enabled: !!profile?.tenant_id,
    refetchInterval: getConfig().polling.dashboardRefetchMs,
  });
}

export function useRecentAlerts() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["recent-alerts", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      // Get overdue invoices (limited for alerts) - filtered by tenant_id
      const { data: overdueInvoices } = await supabase
        .from("invoices")
        .select("id, student_id, due_date, total_amount")
        .eq("tenant_id", profile.tenant_id)
        .eq("status", "overdue")
        .range(0, 4); // Get 5 records

      // Get low attendance students (sample) - filtered by tenant_id
      const config = getConfig();
      const { data: lowAttendance } = await supabase
        .from("attendance_records")
        .select("student_id, status")
        .eq("tenant_id", profile.tenant_id)
        .range(0, config.database.queryLimit - 1);

      const alerts = [];

      // Add overdue invoice alerts
      overdueInvoices?.forEach((invoice) => {
        alerts.push({
          id: `invoice-${invoice.id}`,
          type: "overdue_invoice",
          severity: "high",
          message: `Invoice overdue: ${invoice.total_amount} KES`,
          studentId: invoice.student_id,
        });
      });

      return alerts.slice(0, 10);
    },
    enabled: !!profile?.tenant_id,
  });
}
