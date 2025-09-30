import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

// ============================================================================
// ANALYTICS QUERIES
// ============================================================================

/**
 * Get student analytics
 */
export function useStudentAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_analytics", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Total students
      const { count: totalStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id);

      // Active students
      const { count: activeStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id)
        .eq("status", "active");

      // Suspended students
      const { count: suspendedStudents } = await supabase
        .from("students")
        .select("*", { count: "exact", head: true })
        .eq("profiles.school_id", profile.school_id)
        .eq("status", "suspended");

      // Students by class
      const { data: studentsByClass } = await supabase
        .from("enrollments")
        .select(`
          class_sections(name),
          students(id)
        `)
        .eq("students.profiles.school_id", profile.school_id);

      // Group by class
      const classDistribution = studentsByClass?.reduce((acc: Record<string, number>, enrollment: any) => {
        const className = enrollment.class_sections?.name || "Unknown";
        acc[className] = (acc[className] || 0) + 1;
        return acc;
      }, {}) || {};

      return {
        totalStudents: totalStudents || 0,
        activeStudents: activeStudents || 0,
        suspendedStudents: suspendedStudents || 0,
        classDistribution,
      };
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get academic performance analytics
 */
export function useAcademicAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["academic_analytics", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Total assessments
      const { count: totalAssessments } = await supabase
        .from("assessments")
        .select("*", { count: "exact", head: true })
        .eq("school_id", profile.school_id);

      // Average grades by subject
      const { data: gradesData } = await supabase
        .from("grades")
        .select(`
          score,
          assessments(
            courses(name),
            total_score
          )
        `)
        .eq("school_id", profile.school_id)
        .not("score", "is", null);

      // Calculate averages by subject
      const subjectAverages = gradesData?.reduce((acc: Record<string, { total: number; count: number }>, grade: any) => {
        const subject = grade.assessments?.courses?.name || "Unknown";
        if (!acc[subject]) {
          acc[subject] = { total: 0, count: 0 };
        }
        acc[subject].total += grade.score;
        acc[subject].count += 1;
        return acc;
      }, {}) || {};

      // Convert to percentages
      const subjectPerformance = Object.entries(subjectAverages).map(([subject, data]) => ({
        subject,
        average: data.count > 0 ? (data.total / data.count) : 0,
        count: data.count,
      }));

      // Grade distribution
      const gradeDistribution = gradesData?.reduce((acc: Record<string, number>, grade: any) => {
        const percentage = grade.assessments?.total_score ? (grade.score / grade.assessments.total_score) * 100 : 0;
        let gradeLevel = "F";
        if (percentage >= 90) gradeLevel = "A";
        else if (percentage >= 80) gradeLevel = "B";
        else if (percentage >= 70) gradeLevel = "C";
        else if (percentage >= 60) gradeLevel = "D";
        
        acc[gradeLevel] = (acc[gradeLevel] || 0) + 1;
        return acc;
      }, {}) || {};

      return {
        totalAssessments: totalAssessments || 0,
        subjectPerformance,
        gradeDistribution,
      };
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get financial analytics
 */
export function useFinancialAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["financial_analytics", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Total revenue
      const { data: payments } = await supabase
        .from("payments")
        .select("amount, created_at")
        .eq("school_id", profile.school_id)
        .eq("status", "completed");

      const totalRevenue = payments?.reduce((sum, payment) => sum + payment.amount, 0) || 0;

      // Monthly revenue
      const monthlyRevenue = payments?.reduce((acc: Record<string, number>, payment) => {
        const month = new Date(payment.created_at).toISOString().slice(0, 7); // YYYY-MM
        acc[month] = (acc[month] || 0) + payment.amount;
        return acc;
      }, {}) || {};

      // Pending fees
      const { data: pendingInvoices } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount")
        .eq("school_id", profile.school_id)
        .eq("status", "pending");

      const pendingFees = pendingInvoices?.reduce((sum, invoice) => 
        sum + (invoice.total_amount - (invoice.paid_amount || 0)), 0) || 0;

      // Payment methods
      const { data: paymentMethods } = await supabase
        .from("payments")
        .select("payment_method")
        .eq("school_id", profile.school_id)
        .eq("status", "completed");

      const methodDistribution = paymentMethods?.reduce((acc: Record<string, number>, payment) => {
        const method = payment.payment_method || "Unknown";
        acc[method] = (acc[method] || 0) + 1;
        return acc;
      }, {}) || {};

      return {
        totalRevenue,
        monthlyRevenue,
        pendingFees,
        methodDistribution,
      };
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get attendance analytics
 */
export function useAttendanceAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_analytics", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Total attendance records
      const { count: totalRecords } = await supabase
        .from("attendance_records")
        .select("*", { count: "exact", head: true })
        .eq("school_id", profile.school_id);

      // Attendance by status
      const { data: attendanceData } = await supabase
        .from("attendance_records")
        .select("status")
        .eq("school_id", profile.school_id);

      const statusDistribution = attendanceData?.reduce((acc: Record<string, number>, record) => {
        acc[record.status] = (acc[record.status] || 0) + 1;
        return acc;
      }, {}) || {};

      // Calculate percentages
      const total = Object.values(statusDistribution).reduce((sum, count) => sum + count, 0);
      const attendancePercentages = Object.entries(statusDistribution).map(([status, count]) => ({
        status,
        count,
        percentage: total > 0 ? (count / total) * 100 : 0,
      }));

      // Monthly attendance trend
      const { data: monthlyData } = await supabase
        .from("attendance_records")
        .select("status, created_at")
        .eq("school_id", profile.school_id);

      const monthlyTrend = monthlyData?.reduce((acc: Record<string, { present: number; absent: number }>, record) => {
        const month = new Date(record.created_at).toISOString().slice(0, 7);
        if (!acc[month]) {
          acc[month] = { present: 0, absent: 0 };
        }
        if (record.status === "present") {
          acc[month].present += 1;
        } else {
          acc[month].absent += 1;
        }
        return acc;
      }, {}) || {};

      return {
        totalRecords: totalRecords || 0,
        statusDistribution,
        attendancePercentages,
        monthlyTrend,
      };
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get staff analytics
 */
export function useStaffAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff_analytics", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Total staff
      const { count: totalStaff } = await supabase
        .from("staff")
        .select("*", { count: "exact", head: true })
        .eq("school_id", profile.school_id);

      // Staff by role
      const { data: staffData } = await supabase
        .from("staff")
        .select("role")
        .eq("school_id", profile.school_id);

      const roleDistribution = staffData?.reduce((acc: Record<string, number>, staff) => {
        acc[staff.role] = (acc[staff.role] || 0) + 1;
        return acc;
      }, {}) || {};

      // Staff by department
      const { data: departmentData } = await supabase
        .from("staff")
        .select(`
          departments(name)
        `)
        .eq("school_id", profile.school_id);

      const departmentDistribution = departmentData?.reduce((acc: Record<string, number>, staff) => {
        const dept = staff.departments?.name || "No Department";
        acc[dept] = (acc[dept] || 0) + 1;
        return acc;
      }, {}) || {};

      return {
        totalStaff: totalStaff || 0,
        roleDistribution,
        departmentDistribution,
      };
    },
    enabled: !!profile?.school_id,
  });
}

/**
 * Get comprehensive dashboard analytics
 */
export function useDashboardAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["dashboard_analytics", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Get all analytics in parallel
      const [
        studentAnalytics,
        academicAnalytics,
        financialAnalytics,
        attendanceAnalytics,
        staffAnalytics,
      ] = await Promise.all([
        useStudentAnalytics().queryFn(),
        useAcademicAnalytics().queryFn(),
        useFinancialAnalytics().queryFn(),
        useAttendanceAnalytics().queryFn(),
        useStaffAnalytics().queryFn(),
      ]);

      return {
        students: studentAnalytics,
        academic: academicAnalytics,
        financial: financialAnalytics,
        attendance: attendanceAnalytics,
        staff: staffAnalytics,
      };
    },
    enabled: !!profile?.school_id,
  });
}

// ============================================================================
// ANALYTICS HELPERS
// ============================================================================

/**
 * Get chart data for student distribution
 */
export function useStudentChartData() {
  const { data: analytics } = useStudentAnalytics();

  return {
    labels: Object.keys(analytics?.classDistribution || {}),
    datasets: [{
      label: "Students",
      data: Object.values(analytics?.classDistribution || {}),
      backgroundColor: [
        "#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6",
        "#06B6D4", "#84CC16", "#F97316", "#EC4899", "#6B7280"
      ],
    }],
  };
}

/**
 * Get chart data for grade distribution
 */
export function useGradeChartData() {
  const { data: analytics } = useAcademicAnalytics();

  return {
    labels: Object.keys(analytics?.gradeDistribution || {}),
    datasets: [{
      label: "Grades",
      data: Object.values(analytics?.gradeDistribution || {}),
      backgroundColor: [
        "#10B981", // A - Green
        "#3B82F6", // B - Blue
        "#F59E0B", // C - Yellow
        "#EF4444", // D - Red
        "#6B7280", // F - Gray
      ],
    }],
  };
}

/**
 * Get chart data for monthly revenue
 */
export function useRevenueChartData() {
  const { data: analytics } = useFinancialAnalytics();

  const months = Object.keys(analytics?.monthlyRevenue || {}).sort();
  const revenue = months.map(month => analytics?.monthlyRevenue?.[month] || 0);

  return {
    labels: months,
    datasets: [{
      label: "Revenue (KES)",
      data: revenue,
      borderColor: "#10B981",
      backgroundColor: "#10B98120",
      fill: true,
    }],
  };
}

/**
 * Get chart data for attendance trend
 */
export function useAttendanceChartData() {
  const { data: analytics } = useAttendanceAnalytics();

  const months = Object.keys(analytics?.monthlyTrend || {}).sort();
  const present = months.map(month => analytics?.monthlyTrend?.[month]?.present || 0);
  const absent = months.map(month => analytics?.monthlyTrend?.[month]?.absent || 0);

  return {
    labels: months,
    datasets: [
      {
        label: "Present",
        data: present,
        backgroundColor: "#10B981",
      },
      {
        label: "Absent",
        data: absent,
        backgroundColor: "#EF4444",
      },
    ],
  };
}
