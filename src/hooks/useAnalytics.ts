import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client.ts";

export function useStudentAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_analytics", profile?.tenant_id],
    queryFn: async () => {
      // Get total students count with proper subquery
      const { data: profilesInTenant } = await supabase
        .from("profiles")
        .select("id")
        .eq("tenant_id", profile?.tenant_id || "");

      const profileIds = (profilesInTenant || []).map(p => p?.id).filter((id): id is string => !!id);

      const { count: totalStudents } = await supabase
        .from("students")
        .select("id", { count: "exact", head: true })
        .eq("status", "active")
        .in("profile_id", profileIds);

      // Get class distribution
      const { data: enrollments } = await supabase
        .from("enrollments")
        .select(`
          class_section_id,
          class_sections!inner(name)
        `)
        .eq("status", "active");

      const classDistribution: Record<string, number> = {};
      enrollments?.forEach((e) => {
        const className = (e as { class_sections: { name: string } }).class_sections.name;
        classDistribution[className] = (classDistribution[className] || 0) + 1;
      });

      const labels = Object.keys(classDistribution);
      const data = Object.values(classDistribution);

      return {
        totalStudents: totalStudents || 0,
        activeStudents: totalStudents || 0,
        suspendedStudents: 0,
        classDistribution,
        labels,
        datasets: [{
          label: "Students per Class",
          data,
          backgroundColor: "hsl(var(--primary))",
        }],
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAcademicAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["academic_analytics", profile?.tenant_id],
    queryFn: async () => {
      // Get assessments count
      const { count: totalAssessments } = await supabase
        .from("assessments")
        .select("id", { count: "exact", head: true });

      // Get subject performance
      const { data: grades } = await supabase
        .from("grades")
        .select(`
          score,
          assessment:assessments!inner(
            course:courses!inner(name, code)
          )
        `);

      const subjectPerformance: Record<string, { total: number; count: number; name: string }> = {};

      grades?.forEach((g) => {
        // Safely access nested properties with null checks
        const grade = g as { score: number | string; assessment: { course: { code: string; name: string } } };
        const courseCode = grade?.assessment?.course?.code || "Unknown";
        const courseName = grade?.assessment?.course?.name || "Unknown";
        const score = Number(grade?.score || 0);

        if (isNaN(score) || score < 0 || score > 100) {
          // Skip invalid scores
          return;
        }

        if (!subjectPerformance[courseCode]) {
          subjectPerformance[courseCode] = { total: 0, count: 0, name: courseName };
        }
        subjectPerformance[courseCode].total += score;
        subjectPerformance[courseCode].count += 1;
      });

      const subjectPerformanceArray = Object.entries(subjectPerformance).map(([code, data]) => ({
        subject: data.name,
        average: data.count > 0 ? data.total / data.count : 0,
        count: data.count,
      }));

      // Grade distribution (A, B, C, D, E, F)
      const gradeDistribution: Record<string, number> = {
        A: 0, B: 0, C: 0, D: 0, E: 0, F: 0
      };

      grades?.forEach((g) => {
        const score = Number((g as { score: number | string })?.score || 0);
        // Only process valid scores
        if (isNaN(score) || score < 0 || score > 100) {
          return;
        }
        if (score >= 80) gradeDistribution.A++;
        else if (score >= 70) gradeDistribution.B++;
        else if (score >= 60) gradeDistribution.C++;
        else if (score >= 50) gradeDistribution.D++;
        else if (score >= 40) gradeDistribution.E++;
        else gradeDistribution.F++;
      });

      return {
        totalAssessments: totalAssessments || 0,
        subjectPerformance: subjectPerformanceArray,
        gradeDistribution,
        labels: Object.keys(gradeDistribution),
        datasets: [{
          label: "Grade Distribution",
          data: Object.values(gradeDistribution),
          backgroundColor: [
            "hsl(142, 76%, 36%)", // A - green
            "hsl(173, 58%, 39%)", // B - teal
            "hsl(198, 93%, 60%)", // C - blue
            "hsl(48, 96%, 53%)",  // D - yellow
            "hsl(25, 95%, 53%)",  // E - orange
            "hsl(0, 84%, 60%)",   // F - red
          ],
        }],
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useFinancialAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["financial_analytics", profile?.tenant_id],
    queryFn: async () => {
      // Get payments
      const { data: payments } = await supabase
        .from("payments")
        .select("amount, method, created_at")
        .eq("status", "completed");

      const totalRevenue = (payments || []).reduce((sum, p) => {
        const amount = Number(p?.amount || 0);
        return sum + (isNaN(amount) ? 0 : amount);
      }, 0);

      // Monthly revenue
      const monthlyRevenue: Record<string, number> = {};
      payments?.forEach((p) => {
        const month = new Date(p.created_at).toISOString().slice(0, 7);
        monthlyRevenue[month] = (monthlyRevenue[month] || 0) + Number(p.amount);
      });

      // Method distribution
      const methodDistribution: Record<string, number> = {};
      payments?.forEach((p) => {
        methodDistribution[p.method] = (methodDistribution[p.method] || 0) + 1;
      });

      // Pending fees
      const { data: invoices } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount")
        .eq("status", "pending");

      const pendingFees = invoices?.reduce(
        (sum, inv) => sum + (Number(inv.total_amount) - Number(inv.paid_amount || 0)),
        0
      ) || 0;

      const labels = Object.keys(monthlyRevenue).sort();
      const data = labels.map(month => monthlyRevenue[month]);

      return {
        totalRevenue,
        monthlyRevenue,
        pendingFees,
        methodDistribution,
        labels,
        datasets: [{
          label: "Monthly Revenue",
          data,
          backgroundColor: "hsl(var(--primary))",
          borderColor: "hsl(var(--primary))",
          borderWidth: 2,
        }],
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAttendanceAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_analytics", profile?.tenant_id],
    queryFn: async () => {
      // Get attendance records
      const { data: records, count: totalRecords } = await supabase
        .from("attendance_records")
        .select("status, created_at", { count: "exact" });

      // Status distribution
      const statusDistribution: Record<string, number> = {};
      records?.forEach((r) => {
        statusDistribution[r.status] = (statusDistribution[r.status] || 0) + 1;
      });

      const attendancePercentages = Object.entries(statusDistribution).map(([status, count]) => ({
        status,
        count,
        percentage: totalRecords ? (count / totalRecords) * 100 : 0,
      }));

      // Monthly trend
      const monthlyTrend: Record<string, { present: number; absent: number }> = {};
      records?.forEach((r) => {
        const month = new Date(r.created_at).toISOString().slice(0, 7);
        if (!monthlyTrend[month]) {
          monthlyTrend[month] = { present: 0, absent: 0 };
        }
        if (r.status === "present") {
          monthlyTrend[month].present++;
        } else {
          monthlyTrend[month].absent++;
        }
      });

      const labels = Object.keys(monthlyTrend).sort();
      const presentData = labels.map(month => monthlyTrend[month].present);
      const absentData = labels.map(month => monthlyTrend[month].absent);

      return {
        totalRecords: totalRecords || 0,
        statusDistribution,
        attendancePercentages,
        monthlyTrend,
        labels,
        datasets: [
          {
            label: "Present",
            data: presentData,
            backgroundColor: "hsl(142, 76%, 36%)",
            borderColor: "hsl(142, 76%, 36%)",
          },
          {
            label: "Absent",
            data: absentData,
            backgroundColor: "hsl(0, 84%, 60%)",
            borderColor: "hsl(0, 84%, 60%)",
          },
        ],
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useStaffAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff_analytics", profile?.tenant_id],
    queryFn: async () => {
      // Get staff count
      const { count: totalStaff } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true });

      // Get role distribution
      const { data: userRoles } = await supabase
        .from("user_roles")
        .select("role");

      const roleDistribution: Record<string, number> = {};
      userRoles?.forEach((ur) => {
        roleDistribution[ur.role] = (roleDistribution[ur.role] || 0) + 1;
      });

      // Get department distribution
      const { data: staffDepts } = await supabase
        .from("staff_departments")
        .select(`
          departments!inner(name)
        `);

      const departmentDistribution: Record<string, number> = {};
      staffDepts?.forEach((sd) => {
        const deptName = (sd.departments as { name?: string })?.name;
        if (deptName) {
          departmentDistribution[deptName] = (departmentDistribution[deptName] || 0) + 1;
        }
      });

      return {
        totalStaff: totalStaff || 0,
        roleDistribution,
        departmentDistribution,
      };
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAnalyticsOverview() {
  const studentData = useStudentAnalytics();
  const academicData = useAcademicAnalytics();
  const financialData = useFinancialAnalytics();
  const attendanceData = useAttendanceAnalytics();
  const staffData = useStaffAnalytics();

  return {
    studentData: studentData.data,
    academicData: academicData.data,
    financialData: financialData.data,
    attendanceData: attendanceData.data,
    staffData: staffData.data,
    isLoading: studentData.isLoading || academicData.isLoading || financialData.isLoading || attendanceData.isLoading || staffData.isLoading,
  };
}

// Compatibility exports for analytics components
export const useDashboardAnalytics = useAnalyticsOverview;
export const useStudentChartData = useStudentAnalytics;
export const useGradeChartData = useAcademicAnalytics;
export const useRevenueChartData = useFinancialAnalytics;
export const useAttendanceChartData = useAttendanceAnalytics;
