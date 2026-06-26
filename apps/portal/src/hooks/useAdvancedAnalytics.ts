import { useQuery } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";
import {
  fetchAdvancedAnalytics,
  fetchCoursePerformanceData,
  type AdvancedAnalyticsData as AdvancedDashboardData,
  type CoursePerformanceItem,
} from "@/lib/api/analytics";
import type {
  AdvancedAnalyticsData,
  _StudentRanking,
  StudentAtRisk,
  ClassPerformance,
  _FeeCollectionAnalytics,
  _StudentEngagement,
  ClassComparison,
} from "@/types/analytics";

export type { AdvancedDashboardData };

/**
 * Hook for AdvancedDashboard page - uses API layer instead of inline queries
 */
export function useAdvancedDashboardStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["advanced-dashboard-stats", profile?.tenant_id],
    queryFn: () => fetchAdvancedAnalytics(profile!.tenant_id!),
    enabled: !!profile?.tenant_id,
  });
}

export function useAttendancePatterns(
  classSectionId?: string,
  startDate?: string,
  endDate?: string
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      "attendance-patterns",
      profile?.tenant_id,
      classSectionId,
      startDate,
      endDate,
    ],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Use backend API for attendance analytics
      try {
        const params = new URLSearchParams();
        if (classSectionId) params.append('class_id', classSectionId);
        if (startDate) params.append('start_date', startDate);
        if (endDate) params.append('end_date', endDate);
        
        const response = await backendApi.get(`/analytics/attendance/by-class?${params.toString()}`);
        return response.data;
      } catch (error) {
        prodConsole.error('Failed to fetch attendance patterns:', error);
        return [];
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

export function usePerformanceTrends(studentId?: string, termId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["performance-trends", studentId, termId, profile?.tenant_id],
    queryFn: async () => {
      if (!studentId && !profile?.tenant_id) return [];

      try {
        const params = new URLSearchParams();
        if (studentId) params.append('studentId', studentId);
        if (termId) params.append('termId', termId);
        
        const response = await backendApi.get(`/analytics/advanced/performance-trends?${params.toString()}`);
        return response.data || [];
      } catch (error) {
        prodConsole.error('Failed to fetch performance trends:', error);
        return [];
      }
    },
    enabled: !!studentId || !!profile?.tenant_id,
  });
}

export function useFeeCollectionAnalytics(academicYearId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee-collection-analytics", profile?.tenant_id, academicYearId],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Backend has no /analytics/fees; derive collection analytics from the
      // finance collection-rate endpoint and map into the card's shape.
      try {
        const response = await backendApi.get('/finance/analytics/collection-rate');
        const d = (response.data ?? {}) as Record<string, unknown>;
        const totalInvoiced = Number(d.total_invoiced) || 0;
        const totalCollected = Number(d.total_collected) || 0;
        const outstanding = Math.max(totalInvoiced - totalCollected, 0);
        return {
          totalInvoiced,
          collectionRate: Number(d.collection_rate) || 0,
          statusBreakdown: {
            paid: totalCollected,
            pending: outstanding,
            overdue: 0,
          },
        };
      } catch (error) {
        prodConsole.error('Failed to fetch fee collection analytics:', error);
        return null;
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

// Alias for backwards compatibility
export const useFeeCollection = useFeeCollectionAnalytics;

/**
 * Advanced analytics for class comparisons
 */
export function useClassComparison() {
  const { profile } = useAuth();

  return useQuery<ClassComparison[]>({
    queryKey: ["class_comparison", profile?.tenant_id],
    queryFn: async () => {
      // Use backend API for class comparisons
      try {
        const response = await backendApi.get('/analytics/class-comparisons');
        return response.data;
      } catch (error) {
        prodConsole.error('Failed to fetch class comparisons:', error);
        return [];
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Students at risk of failing
 */
export function useStudentsAtRisk() {
  const { profile } = useAuth();

  return useQuery<StudentAtRisk[]>({
    queryKey: ["students_at_risk", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      try {
        const response = await backendApi.get('/analytics/advanced/students-at-risk');
        return response.data || [];
      } catch (error) {
        prodConsole.error('Failed to fetch students at risk:', error);
        return [];
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Student engagement metrics
 */
export function useStudentEngagement() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_engagement", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) {
        return {
          attendance: { score: 0, change: 0, trend: "stable" as const, description: "" },
          submissions: { score: 0, change: 0, trend: "stable" as const, description: "" },
          participation: { score: 0, change: 0, trend: "stable" as const, description: "" },
        };
      }

      try {
        const response = await backendApi.get('/analytics/advanced/student-engagement');
        return response.data || {
          attendance: { score: 0, change: 0, trend: "stable", description: "" },
          submissions: { score: 0, change: 0, trend: "stable", description: "" },
          participation: { score: 0, change: 0, trend: "stable", description: "" },
        };
      } catch (error) {
        prodConsole.error('Failed to fetch student engagement:', error);
        return {
          attendance: { score: 0, change: 0, trend: "stable", description: "" },
          submissions: { score: 0, change: 0, trend: "stable", description: "" },
          participation: { score: 0, change: 0, trend: "stable", description: "" },
        };
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAdvancedAnalytics() {
  const { profile } = useAuth();

  return useQuery<AdvancedAnalyticsData | null>({
    queryKey: ["advanced-analytics", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      try {
        const response = await backendApi.get('/analytics/advanced/overview');
        return response.data as AdvancedAnalyticsData;
      } catch (error) {
        prodConsole.error('Failed to fetch advanced analytics:', error);
        return null;
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

/**
 * Per-subject average + period-over-period trend for the Course Performance
 * card. Backed by /analytics/charts/course-performance (tenant from JWT).
 */
export function useCoursePerformance() {
  const { profile } = useAuth();

  return useQuery<CoursePerformanceItem[]>({
    queryKey: ["course-performance", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      try {
        return await fetchCoursePerformanceData();
      } catch (error) {
        prodConsole.error("Failed to fetch course performance:", error);
        return [];
      }
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useClassPerformanceComparison(academicYearId: string) {
  return useQuery<ClassPerformance[]>({
    queryKey: ["class-performance-comparison", academicYearId],
    queryFn: async () => {
      if (!academicYearId) return [];

      try {
        const response = await backendApi.get(`/analytics/advanced/class-performance?academicYearId=${academicYearId}`);
        return response.data || [];
      } catch (error) {
        prodConsole.error('Failed to fetch class performance comparison:', error);
        return [];
      }
    },
    enabled: !!academicYearId,
  });
}
