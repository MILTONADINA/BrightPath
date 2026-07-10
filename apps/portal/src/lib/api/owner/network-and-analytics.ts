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

/** Raw school row shape returned by GET /owner/schools (Prisma columns). */
type RawOwnerSchool = OrganizationSchool & {
  type?: string | null;
  is_active?: boolean | null;
  principal_id?: string | null;
};

/**
 * Fetch schools directory list with stats (student_count, staff_count, principal).
 * This is the primary function for SchoolsDirectory.tsx and OwnerDashboard.tsx.
 *
 * GET /owner/schools returns the raw school rows (address/phone/email/type the
 * edit dialog prefills from) but no stats, so we merge those with the already
 * enriched GET /owner/dashboard/schools (student/staff counts, principal_name,
 * status). Raw columns are normalized to what the UI reads: type -> school_type,
 * is_active/`inactive` -> `active`|`suspended` (aligned with the suspend action).
 */
export async function fetchSchoolsDirectoryList(
  search?: string
): Promise<SchoolDirectoryItem[]> {
  const [rawRes, stats] = await Promise.all([
    backendApi.get<RawOwnerSchool[]>('/owner/schools', {
      params: search ? { search } : undefined,
    }),
    fetchDashboardSchools(search),
  ]);
  const statsById = new Map(stats.map((s) => [s.id, s]));
  return rawRes.data.map((school) => {
    const stat = statsById.get(school.id);
    const status =
      stat?.status ?? (school.is_active === false ? 'suspended' : 'active');
    return {
      ...school,
      school_type: school.school_type ?? school.type ?? null,
      status: status === 'inactive' ? 'suspended' : status,
      principal_name: stat?.principal_name ?? null,
      principal_id: school.principal_id ?? null,
      student_count: stat?.student_count ?? 0,
      staff_count: stat?.staff_count ?? 0,
    };
  });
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
