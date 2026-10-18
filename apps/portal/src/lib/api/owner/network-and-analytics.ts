import { backendApi } from '../backendApi';
import { normalizeExactMoney } from '@/lib/exact-money';
import { asRecord, finiteOrNull, readCurrency } from '../measured-metric';
import { fetchOrganizationSchools } from './context-and-org';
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
  const { data } = await backendApi.get<unknown>(
    '/owner/network/metrics',
    { params: dateRange }
  );
  const row = asRecord(data);
  const attendanceRate = finiteOrNull(row.attendance_rate);
  const collectionRate = finiteOrNull(row.collection_rate);
  const totalRevenue =
    typeof row.total_revenue === 'string'
      ? normalizeExactMoney(row.total_revenue)
      : null;
  const totalInvoiced =
    typeof row.total_invoiced === 'string'
      ? normalizeExactMoney(row.total_invoiced)
      : null;
  if (
    attendanceRate === null ||
    collectionRate === null ||
    totalRevenue === null ||
    totalInvoiced === null
  ) {
    throw new Error('Owner network metrics response is malformed');
  }
  return {
    attendance_rate: attendanceRate,
    collection_rate: collectionRate,
    total_revenue: totalRevenue,
    total_invoiced: totalInvoiced,
    currency: readCurrency(row),
  };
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

function mergeSchoolStats(
  schools: RawOwnerSchool[],
  stats: DashboardSchoolItem[],
): SchoolDirectoryItem[] {
  const statsById = new Map(stats.map((school) => [school.id, school]));
  return schools.map((school) => {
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
  return mergeSchoolStats(rawRes.data, stats);
}

/**
 * Fetch schools list with stats, scoped to ONE organization when the caller
 * names one.
 *
 * INV-TENANCY-003: this used to be a bare alias for fetchSchoolsDirectoryList
 * with the organization id discarded (`_organizationId`), so the
 * organization-scoped owner view (useSchoolsListWithStats(organizationId))
 * listed every school in the TENANT — the other organization's schools, their
 * principals and their student/staff counts.
 *
 * Both raw rows and enriched stats are server-filtered by the organization.
 * If either scoped read fails, the error propagates; an unscoped list must
 * never be the fallback for an unknown scope.
 */
export async function fetchSchoolsListWithStats(
  organizationId?: string,
  searchQuery?: string
): Promise<SchoolWithStats[]> {
  if (!organizationId) return fetchSchoolsDirectoryList(searchQuery);

  const [orgSchools, stats] = await Promise.all([
    fetchOrganizationSchools(organizationId),
    fetchDashboardSchools(searchQuery, organizationId),
  ]);
  const term = searchQuery?.trim().toLocaleLowerCase();
  const visible = term
    ? orgSchools.filter((school) => school.name.toLocaleLowerCase().includes(term))
    : orgSchools;
  return mergeSchoolStats(visible as RawOwnerSchool[], stats);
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
  search?: string,
  organizationId?: string,
): Promise<DashboardSchoolItem[]> {
  // A failed dashboard read is not a network with zero schools; propagate it
  // to preserve the UI's error-versus-empty distinction (INV-TRUTH-001).
  const { data } = await backendApi.get<DashboardSchoolItem[]>(
    '/owner/dashboard/schools',
    {
      params:
        search || organizationId
          ? {
              ...(search ? { search } : {}),
              ...(organizationId ? { organizationId } : {}),
            }
          : undefined,
    }
  );
  return data;
}

/**
 * Fetch dashboard-specific metrics: recent enrollments + per-school collection rates.
 * Backend endpoint: GET /owner/dashboard/metrics
 */
export async function fetchDashboardMetrics(): Promise<DashboardMetrics | null> {
  // Null is reserved for a genuine no-metrics response; transport failures
  // must remain observable to the routed dashboard (INV-TRUTH-001).
  const { data } = await backendApi.get<DashboardMetrics>(
    '/owner/dashboard/metrics'
  );
  return data;
}
