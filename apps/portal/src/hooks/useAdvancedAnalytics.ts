import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchAdvancedAnalytics,
  fetchCoursePerformanceData,
  type AdvancedAnalyticsData as AdvancedDashboardData,
  type CoursePerformanceItem,
} from '@/lib/api/analytics';
import type {
  AdvancedAnalyticsData,
  StudentAtRisk,
  ClassPerformance,
  ClassComparison,
} from '@/types/analytics';

export type { AdvancedDashboardData };

/**
 * Hook for AdvancedDashboard page - uses API layer instead of inline queries
 */
export function useAdvancedDashboardStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['advanced-dashboard-stats', profile?.tenant_id],
    // The tenant is derived server-side from the JWT; this argument was
    // silently discarded (fetchAdvancedAnalytics takes none) and only looked
    // like scoping.
    queryFn: () => fetchAdvancedAnalytics(),
    enabled: !!profile?.tenant_id,
  });
}

export function useAttendancePatterns(
  classSectionId?: string,
  startDate?: string,
  endDate?: string,
) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: [
      'attendance-patterns',
      profile?.tenant_id,
      classSectionId,
      startDate,
      endDate,
    ],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const params = new URLSearchParams();
      if (classSectionId) params.append('class_id', classSectionId);
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);

      const response = await backendApi.get(
        `/analytics/attendance/by-class?${params.toString()}`,
      );
      return response.data;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function usePerformanceTrends(studentId?: string, termId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['performance-trends', studentId, termId, profile?.tenant_id],
    queryFn: async () => {
      if (!studentId && !profile?.tenant_id) return [];

      const params = new URLSearchParams();
      if (studentId) params.append('studentId', studentId);
      if (termId) params.append('termId', termId);

      const response = await backendApi.get(
        `/analytics/advanced/performance-trends?${params.toString()}`,
      );
      return response.data;
    },
    enabled: !!studentId || !!profile?.tenant_id,
  });
}

export function useFeeCollectionAnalytics(academicYearId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ['fee-collection-analytics', profile?.tenant_id, academicYearId],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      // Backend has no /analytics/fees; derive collection analytics from the
      // finance collection-rate endpoint and map into the card's shape.
      //
      // The OVERDUE bucket is fetched, not invented: it used to be the literal
      // `overdue: 0` while every unpaid shilling — past due or not — was
      // bucketed as Pending, so a school with nothing but overdue debt saw a
      // destructive-coloured bar at zero. /finance/overdue-fees is narrowed by
      // the same resolveTenantCurrency and is open to every caller of
      // collection-rate.
      const [response, overdueResponse] = await Promise.all([
        backendApi.get('/finance/analytics/collection-rate'),
        backendApi
          .get('/finance/overdue-fees')
          .catch(() => ({ data: null as unknown })),
      ]);
      const d = (response.data ?? {}) as Record<string, unknown>;
      const o = (overdueResponse?.data ?? null) as Record<string, unknown> | null;
      const totalInvoiced = Number(d.total_invoiced) || 0;
      const totalCollected = Number(d.total_collected) || 0;
      const outstanding = Math.max(totalInvoiced - totalCollected, 0);
      // The server states which denomination each aggregate was narrowed to.
      // Never label a server-summed figure with a client default.
      const currency = typeof d.currency === 'string' ? d.currency : null;
      // Combine the two aggregates only when they describe the SAME
      // denomination; a mismatch means one side is stale, which is a
      // "cannot say" and not a zero.
      const overdueComparable =
        o != null && (o.currency ?? null) === currency;
      const overdue = overdueComparable ? Number(o.total) || 0 : null;
      return {
        totalInvoiced,
        currency,
        collectionRate: Number(d.collection_rate) || 0,
        statusBreakdown: {
          paid: totalCollected,
          // The two buckets PARTITION the balance rather than double-counting
          // it; with no comparable overdue figure, everything unpaid stays in
          // Pending and Overdue is reported as unknown.
          pending: overdue === null ? outstanding : Math.max(outstanding - overdue, 0),
          overdue,
        },
      };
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
    queryKey: ['class_comparison', profile?.tenant_id],
    queryFn: async () => {
      const response = await backendApi.get('/analytics/class-comparisons');
      return response.data;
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
    queryKey: ['students_at_risk', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

      const response = await backendApi.get(
        '/analytics/advanced/students-at-risk',
      );
      return response.data;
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
    queryKey: ['student_engagement', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) {
        return {
          attendance: {
            score: 0,
            change: 0,
            trend: 'stable' as const,
            description: '',
          },
          submissions: {
            score: 0,
            change: 0,
            trend: 'stable' as const,
            description: '',
          },
          participation: {
            score: 0,
            change: 0,
            trend: 'stable' as const,
            description: '',
          },
        };
      }

      const response = await backendApi.get(
        '/analytics/advanced/student-engagement',
      );
      return response.data;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useAdvancedAnalytics() {
  const { profile } = useAuth();

  return useQuery<AdvancedAnalyticsData | null>({
    queryKey: [
      'advanced-analytics',
      profile?.tenant_id,
      profile?.organization_id ?? profile?.school_id,
    ],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

      const response = await backendApi.get('/analytics/advanced/overview');
      return response.data as AdvancedAnalyticsData;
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
    queryKey: ['course-performance', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      return fetchCoursePerformanceData();
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useClassPerformanceComparison(academicYearId?: string) {
  const { profile } = useAuth();

  return useQuery<ClassPerformance[]>({
    queryKey: [
      'class-performance-comparison',
      profile?.tenant_id,
      profile?.organization_id ?? profile?.school_id,
      academicYearId,
    ],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const params = new URLSearchParams();
      if (academicYearId) params.set('academicYearId', academicYearId);
      const suffix = params.size > 0 ? `?${params.toString()}` : '';
      const response = await backendApi.get(
        `/analytics/advanced/class-performance${suffix}`,
      );
      return response.data;
    },
    enabled: !!profile?.tenant_id,
  });
}
