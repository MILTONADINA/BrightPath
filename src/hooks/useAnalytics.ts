import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import * as analyticsApi from "@/lib/api/analytics";
import { fetchStudentRankings, type StudentRanking } from "@/lib/api/analytics";

// Re-export types from API
export type {
  StudentAnalyticsData,
  AcademicAnalyticsData,
  FinancialAnalyticsData,
  AttendanceAnalyticsData,
  StaffAnalyticsData,
  StudentRanking,
} from "@/lib/api/analytics";

export function useStudentAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_analytics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;
      return analyticsApi.fetchStudentAnalytics(profile.tenant_id);
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAcademicAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["academic_analytics", profile?.tenant_id],
    queryFn: async () => {
      return analyticsApi.fetchAcademicAnalytics();
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useFinancialAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["financial_analytics", profile?.tenant_id],
    queryFn: async () => {
      return analyticsApi.fetchFinancialAnalytics();
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAttendanceAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["attendance_analytics", profile?.tenant_id],
    queryFn: async () => {
      return analyticsApi.fetchAttendanceAnalytics();
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useStaffAnalytics() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["staff_analytics", profile?.tenant_id],
    queryFn: async () => {
      return analyticsApi.fetchStaffAnalytics();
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

// ========== STUDENT RANKINGS ==========

export function useStudentRankings(selectedClass: string, selectedSubject: string) {
  const { profile, user } = useAuth();

  return useQuery({
    queryKey: ['student-rankings', selectedClass, selectedSubject, profile?.tenant_id],
    queryFn: () => fetchStudentRankings(profile!.tenant_id!, selectedClass, selectedSubject),
    enabled: !!profile?.tenant_id && !!user,
  });
}
