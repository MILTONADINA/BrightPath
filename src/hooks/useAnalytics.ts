import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";

// Note: Analytics hooks return mock data - full implementation pending

export function useStudentAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_analytics", profile?.tenant_id],
    queryFn: async () => {
      return {
        totalStudents: 0,
        activeStudents: 0,
        suspendedStudents: 0,
        classDistribution: {} as Record<string, number>,
        labels: [] as string[],
        datasets: [] as any[],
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
      return {
        totalAssessments: 0,
        subjectPerformance: [] as { subject: string; average: number; count: number }[],
        gradeDistribution: {} as Record<string, number>,
        labels: [] as string[],
        datasets: [] as any[],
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
      return {
        totalRevenue: 0,
        monthlyRevenue: {} as Record<string, number>,
        pendingFees: 0,
        methodDistribution: {} as Record<string, number>,
        labels: [] as string[],
        datasets: [] as any[],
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
      return {
        totalRecords: 0,
        statusDistribution: {} as Record<string, number>,
        attendancePercentages: [] as { status: string; count: number; percentage: number }[],
        monthlyTrend: {} as Record<string, { present: number; absent: number }>,
        labels: [] as string[],
        datasets: [] as any[],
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
      return {
        totalStaff: 0,
        roleDistribution: {} as Record<string, number>,
        departmentDistribution: {} as Record<string, number>,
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

