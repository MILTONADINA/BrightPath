/**
 * Owner API — Analytics, Shared Resources, Principal Assignment
 */

import { backendApi } from '../backendApi';
import { prodConsole } from '@/lib/production-logger';
import type {
  SchoolComparisonData,
  AggregatedReportData,
  SharedResourceData,
  SchoolWithPrincipal,
  AvailablePrincipal,
  NetworkStats,
  NetworkMetrics,
} from './types-and-context';
import { fetchNetworkMetrics, fetchNetworkStats } from './network-and-analytics';

// ============================================================================
// ANALYTICS - SCHOOL COMPARISON
// ============================================================================

/**
 * Fetch inter-school comparison data for NetworkAnalytics.tsx.
 * Backend endpoint: GET /owner/analytics/school-comparison (exists, needs enhancement)
 */
export async function fetchSchoolComparison(
  dateRange: { start: string; end: string }
): Promise<SchoolComparisonData[]> {
  const { data } = await backendApi.get<SchoolComparisonData[]>(
    '/owner/analytics/school-comparison',
    { params: dateRange }
  );
  return data;
}

// ============================================================================
// ANALYTICS - AGGREGATED REPORT
// ============================================================================

/**
 * Fetch a full aggregated report across all schools for NetworkAnalytics.tsx.
 * Backend endpoint: GET /owner/analytics/aggregated-report
 */
export async function fetchAggregatedReport(
  dateRange: { start: string; end: string }
): Promise<AggregatedReportData> {
  try {
    const { data } = await backendApi.get<AggregatedReportData>(
      '/owner/analytics/aggregated-report',
      { params: dateRange }
    );
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch aggregated report, falling back:', error);
    // Fallback: compose from existing endpoints
    const [metrics, stats] = await Promise.all([
      fetchNetworkMetrics(dateRange),
      fetchNetworkStats(),
    ]);
    return {
      total_schools: stats.totalSchools,
      total_students: stats.totalStudents,
      total_staff: stats.totalStaff,
      total_revenue: metrics.total_revenue,
      avg_collection_rate: metrics.collection_rate,
      avg_attendance_rate: metrics.attendance_rate,
      avg_gpa: 0,
      enrollment_trend: [],
      revenue_trend: [],
    };
  }
}

// ============================================================================
// SHARED RESOURCES
// ============================================================================

/**
 * Fetch shared resources across schools in the network.
 * Backend endpoint: GET /owner/shared-resources (exists, returns [] stub)
 */
export async function fetchSharedResources(): Promise<SharedResourceData[]> {
  const { data } = await backendApi.get<SharedResourceData[]>(
    '/owner/shared-resources'
  );
  return data;
}

// ============================================================================
// PRINCIPAL ASSIGNMENT
// ============================================================================

/**
 * Fetch schools with detailed principal info (name + email) for AssignPrincipals.tsx.
 * Backend endpoint: GET /owner/schools/with-principals
 */
export async function fetchSchoolsWithPrincipals(): Promise<SchoolWithPrincipal[]> {
  try {
    const { data } = await backendApi.get<SchoolWithPrincipal[]>(
      '/owner/schools/with-principals'
    );
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch schools with principals:', error);
    return [];
  }
}

/**
 * Fetch available users who could be assigned as principals.
 * Backend endpoint: GET /owner/organizations/:id/available-principals (exists)
 */
export async function fetchAvailablePrincipals(
  organizationId: string
): Promise<AvailablePrincipal[]> {
  const { data } = await backendApi.get<AvailablePrincipal[]>(
    `/owner/organizations/${organizationId}/available-principals`
  );
  return data;
}

/**
 * Assign an existing user as principal of a school.
 * Backend endpoint: POST /owner/schools/:id/assign-principal (exists)
 */
export async function assignPrincipal(
  schoolId: string,
  userId: string
): Promise<void> {
  await backendApi.post(`/owner/schools/${schoolId}/assign-principal`, {
    userId,
  });
}

/**
 * Invite a new principal via email for a school.
 * Backend endpoint: POST /owner/schools/:id/invite-principal (exists)
 */
export async function invitePrincipal(
  schoolId: string,
  email: string,
  name: string
): Promise<void> {
  await backendApi.post(`/owner/schools/${schoolId}/invite-principal`, {
    email,
    name,
  });
}
