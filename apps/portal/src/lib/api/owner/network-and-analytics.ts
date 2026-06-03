import { backendApi } from '../backendApi';
import { prodConsole } from '@/lib/production-logger';
import type {
  NetworkStats,
  NetworkSubscription,
  NetworkMetrics,
  SchoolDirectoryItem,
  SchoolWithStats,
  OrganizationSchool,
  DashboardSchoolItem,
  DashboardMetrics,
} from './types-and-context';

// ============================================================================
// NETWORK STATS
// ============================================================================

/**
 * Fetch network stats (total schools, students, staff).
 * Backend endpoint: GET /owner/network/stats (exists)
 */
export async function fetchNetworkStats(): Promise<NetworkStats> {
  const { data } = await backendApi.get<NetworkStats>('/owner/network/stats');
  return data;
}

/**
 * Fetch network subscription info.
 * Backend endpoint: GET /owner/network/subscription (exists)
 */
export async function fetchNetworkSubscription(): Promise<NetworkSubscription | null> {
  const { data } = await backendApi.get<NetworkSubscription | null>(
    '/owner/network/subscription'
  );
  return data;
}

/**
 * Fetch network-wide aggregated metrics (attendance rate, collection rate, revenue).
 * Backend endpoint: GET /owner/network/metrics (exists)
 */
export async function fetchNetworkMetrics(dateRange?: {
  start: string;
  end: string;
}): Promise<NetworkMetrics> {
  const { data } = await backendApi.get<NetworkMetrics>(
    '/owner/network/metrics',
    { params: dateRange }
  );
  return data;
}

// ============================================================================
// SCHOOLS DIRECTORY (with stats)
// ============================================================================

/**
 * Fetch schools directory list with stats (student_count, staff_count, principal).
 * This is the primary function for SchoolsDirectory.tsx and OwnerDashboard.tsx.
 * Backend endpoint: GET /owner/schools (exists, needs enhancement to include stats)
 */
export async function fetchSchoolsDirectoryList(
  search?: string
): Promise<SchoolDirectoryItem[]> {
  const { data } = await backendApi.get<SchoolDirectoryItem[]>(
    '/owner/schools',
    { params: { search, include: 'stats' } }
  );
  return data;
}

/**
 * Fetch schools list with stats (alias for fetchSchoolsDirectoryList).
 */
export async function fetchSchoolsListWithStats(
  _organizationId?: string,
  searchQuery?: string
): Promise<SchoolWithStats[]> {
  return fetchSchoolsDirectoryList(searchQuery);
}

/**
 * Fetch a single school by ID.
 * Backend endpoint: GET /owner/schools/:id (exists)
 */
export async function fetchSchoolById(
  schoolId: string
): Promise<OrganizationSchool> {
  const { data } = await backendApi.get<OrganizationSchool>(
    `/owner/schools/${schoolId}`
  );
  return data;
}

// ============================================================================
// DASHBOARD-SPECIFIC ENDPOINTS
// ============================================================================

/**
 * Fetch dashboard overview - schools list with full stats for OwnerDashboard.
 * Backend endpoint: GET /owner/dashboard/schools
 */
export async function fetchDashboardSchools(
  search?: string
): Promise<DashboardSchoolItem[]> {
  try {
    const { data } = await backendApi.get<DashboardSchoolItem[]>(
      '/owner/dashboard/schools',
      { params: search ? { search } : undefined }
    );
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch dashboard schools:', error);
    return [];
  }
}

/**
 * Fetch dashboard-specific metrics: recent enrollments + per-school collection rates.
 * Backend endpoint: GET /owner/dashboard/metrics
 */
export async function fetchDashboardMetrics(): Promise<DashboardMetrics | null> {
  try {
    const { data } = await backendApi.get<DashboardMetrics>(
      '/owner/dashboard/metrics'
    );
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch dashboard metrics:', error);
    return null;
  }
}
