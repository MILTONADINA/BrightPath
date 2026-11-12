import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useAuth } from '@/contexts/AuthContext';
import { useHasSchoolWideAttendanceRole } from '@/hooks/useSchoolWideAttendanceAccess';
import {
  fetchAdvancedAnalytics,
  fetchCoursePerformanceData,
  type AdvancedAnalyticsData as AdvancedDashboardData,
  type CoursePerformanceItem,
  type ReviewCueRow,
} from '@/lib/api/analytics';
import type { CollectionRateData } from '@/lib/api/financial';
import {
  compareExactMoney,
  exactMoneyRatioPercent,
  normalizeExactMoney,
  subtractExactMoney,
} from '@/lib/exact-money';
import { normalizeCurrencyCode } from '@/lib/fee-currency';
import type {
  AdvancedAnalyticsData,
  ClassPerformance,
  ClassComparison,
  StudentEngagement,
} from '@/types/analytics';

export type { AdvancedDashboardData };

export interface PerformanceTrend {
  courseName: string;
  courseId: string;
  average: number;
  dates: string[];
  scores: number[];
  trend: 'improving' | 'declining' | 'stable';
}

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
  // INV-TENANCY-020: GET /analytics/attendance/by-class is leadership-only.
  const hasSchoolWideRole = useHasSchoolWideAttendanceRole();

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
    enabled: !!profile?.tenant_id && hasSchoolWideRole,
  });
}

export function usePerformanceTrends(studentId?: string, termId?: string) {
  const { profile } = useAuth();

  return useQuery<PerformanceTrend[]>({
    queryKey: ['performance-trends', studentId, termId, profile?.tenant_id],
    queryFn: async () => {
      if (!studentId && !profile?.tenant_id) return [];

      const params = new URLSearchParams();
      if (studentId) params.append('studentId', studentId);
      if (termId) params.append('termId', termId);

      const response = await backendApi.get<PerformanceTrend[]>(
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

      // Backend has no cohort-bound collection/overdue endpoint. Use the one
      // authoritative collection-rate snapshot and keep overdue explicitly
      // unknown; combining independently timed reads can create an impossible
      // paid + overdue total after a settlement lands between them.
      const response = await backendApi.get<CollectionRateData>(
        '/finance/analytics/collection-rate',
      );
      const d = (response.data ?? {}) as Partial<CollectionRateData>;
      const totalInvoiced = normalizeExactMoney(d.total_invoiced);
      const totalCollected = normalizeExactMoney(d.total_collected);
      const collectionRate = d.collection_rate;
      const currency = normalizeCurrencyCode(d.currency);
      if (
        totalInvoiced === null ||
        totalCollected === null ||
        compareExactMoney(totalInvoiced, '0.00') === -1 ||
        compareExactMoney(totalCollected, '0.00') === -1 ||
        typeof collectionRate !== 'number' ||
        !Number.isFinite(collectionRate) ||
        collectionRate < 0 ||
        collectionRate > 100 ||
        currency === null
      ) {
        throw new Error('Fee collection response is incomplete or invalid');
      }
      const expectedCollectionRate =
        compareExactMoney(totalInvoiced, '0.00') === 0
          ? 0
          : exactMoneyRatioPercent(totalCollected, totalInvoiced);
      const outstandingDifference = subtractExactMoney(
        totalInvoiced,
        totalCollected,
      );
      if (
        outstandingDifference === null ||
        compareExactMoney(outstandingDifference, '0.00') === -1 ||
        expectedCollectionRate === null ||
        collectionRate !== expectedCollectionRate
      ) {
        throw new Error('Fee collection response is incomplete or invalid');
      }
      // The server states which denomination each aggregate was narrowed to.
      // Never label a server-summed figure with a client default.
      return {
        totalInvoiced,
        currency,
        collectionRate,
        statusBreakdown: {
          paid: totalCollected,
          pending: outstandingDifference,
          overdue: null,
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
 * Review cues: SUGGESTED prompts for human review (feature 63, FR-007). Not a
 * prediction and not an at-risk finding.
 */
export function useReviewCues() {
  const { profile } = useAuth();

  return useQuery<ReviewCueRow[]>({
    queryKey: ['review_cues', profile?.tenant_id],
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

  return useQuery<StudentEngagement>({
    queryKey: ['student_engagement', profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) throw new Error('Tenant context unavailable');

      const response = await backendApi.get<StudentEngagement>(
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
