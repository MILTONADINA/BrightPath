/**
 * Owner API Service
 *
 * Handles school owner/network management, organization, schools directory, and stats.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES - ORGANIZATION
// ============================================================================

export interface Organization {
  id: string;
  tenant_id: string;
  name: string;
  slug?: string | null;
  description?: string | null;
  logo_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface OwnerOrganization {
  organization_id: string;
  organizations?: { name: string } | null;
}

// ============================================================================
// TYPES - SCHOOLS
// ============================================================================

export interface OrganizationSchool {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  school_type?: string | null;
  status?: string;
  tenant_id?: string;
  organization_id?: string;
  created_at?: string;
  updated_at?: string;
}

export interface SchoolWithPrincipal {
  id: string;
  name: string;
  principal_id: string | null;
  principal_name: string | null;
  principal_email: string | null;
}

export interface SchoolDirectoryItem extends OrganizationSchool {
  principal_name: string | null;
  principal_id: string | null;
  student_count: number;
  staff_count: number;
}

export type SchoolWithStats = SchoolDirectoryItem;

export interface SchoolFormData {
  name: string;
  address: string;
  phone: string;
  email: string;
  school_type: string;
}

// ============================================================================
// TYPES - STATS
// ============================================================================

export interface NetworkStats {
  totalSchools: number;
  totalStudents: number;
  totalStaff: number;
}

export interface NetworkSubscription {
  current_period_end?: string;
  plan_catalog?: { name?: string; display_name?: string } | null;
}

export interface NetworkMetrics {
  attendance_rate: number;
  collection_rate: number;
  total_revenue: number;
  total_invoiced: number;
}

export interface AggregatedReportData {
  total_schools: number;
  total_students: number;
  total_staff: number;
  total_revenue: number;
  avg_collection_rate: number;
  avg_attendance_rate: number;
  avg_gpa: number;
  enrollment_trend: Array<{ month: string; count: number }>;
  revenue_trend: Array<{ month: string; amount: number }>;
}

export interface SchoolComparisonData {
  school_id: string;
  school_name: string;
  student_count: number;
  staff_count: number;
  total_revenue: number;
  collection_rate: number;
  attendance_rate: number;
  avg_gpa: number;
  active_plan: string | null;
}

// ============================================================================
// ORGANIZATION
// ============================================================================

/**
 * Fetch organizations for current tenant.
 */
export async function fetchOwnerOrganization(): Promise<Organization | null> {
  const { data } = await backendApi.get<Organization[]>('/owner/organizations');
  return data?.[0] ?? null;
}

/**
 * Fetch organization by ID.
 */
export async function fetchOrganizationById(
  organizationId: string
): Promise<Organization> {
  const { data } = await backendApi.get<Organization>(
    `/owner/organizations/${organizationId}`
  );
  return data;
}

/**
 * Fetch all schools in an organization.
 */
export async function fetchOrganizationSchools(
  organizationId: string
): Promise<OrganizationSchool[]> {
  const { data } = await backendApi.get<OrganizationSchool[]>(
    `/owner/organizations/${organizationId}/schools`
  );
  return data;
}

// ============================================================================
// NETWORK STATS
// ============================================================================

/**
 * Fetch network stats.
 */
export async function fetchNetworkStats(): Promise<NetworkStats> {
  const { data } = await backendApi.get<NetworkStats>('/owner/network/stats');
  return data;
}

/**
 * Fetch network subscription.
 */
export async function fetchNetworkSubscription(): Promise<NetworkSubscription | null> {
  const { data } = await backendApi.get<NetworkSubscription | null>(
    '/owner/network/subscription'
  );
  return data;
}

/**
 * Fetch network-wide metrics.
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
// SCHOOLS DIRECTORY
// ============================================================================

/**
 * Fetch schools directory list.
 */
export async function fetchSchoolsDirectoryList(
  search?: string
): Promise<SchoolDirectoryItem[]> {
  const { data } = await backendApi.get<SchoolDirectoryItem[]>(
    '/owner/schools',
    { params: { search } }
  );
  return data;
}

/**
 * Fetch schools list with stats (alias).
 */
export async function fetchSchoolsListWithStats(
  _organizationId?: string,
  searchQuery?: string
): Promise<SchoolWithStats[]> {
  return fetchSchoolsDirectoryList(searchQuery);
}

/**
 * Fetch schools with principals (alias).
 */
export async function fetchSchoolsWithPrincipals(
  organizationId: string
): Promise<SchoolWithPrincipal[]> {
  const schools = await fetchOrganizationSchools(organizationId);
  return schools.map((s) => ({
    id: s.id,
    name: s.name,
    principal_id: null,
    principal_name: null,
    principal_email: null,
  }));
}

/**
 * Fetch a single school.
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
// OWNER DASHBOARD (via roles - compatibility)
// ============================================================================

export interface OwnerOrgViaRoles {
  school_id: string | null;
  organizations?: { name: string } | null;
}

/**
 * Fetch owner org via roles (compatibility).
 */
export async function fetchOwnerOrgViaRoles(): Promise<OwnerOrgViaRoles | null> {
  const org = await fetchOwnerOrganization();
  if (!org) return null;
  return {
    school_id: null,
    organizations: { name: org.name },
  };
}

// ============================================================================
// ANALYTICS - School Comparison (simplified)
// ============================================================================

/**
 * Fetch school comparison data.
 * Note: Complex aggregations handled by backend in future.
 */
export async function fetchSchoolComparison(
  _schools: OrganizationSchool[],
  dateRange: { start: string; end: string }
): Promise<SchoolComparisonData[]> {
  const { data } = await backendApi.get<SchoolComparisonData[]>(
    '/owner/analytics/school-comparison',
    { params: dateRange }
  );
  return data;
}

/**
 * Fetch aggregated report.
 * Note: Complex aggregations handled by backend in future.
 */
export async function fetchAggregatedReport(
  _schools: OrganizationSchool[],
  _dateRange: { start: string; end: string }
): Promise<AggregatedReportData> {
  const metrics = await fetchNetworkMetrics(_dateRange);
  const stats = await fetchNetworkStats();

  return {
    total_schools: stats.totalSchools,
    total_students: stats.totalStudents,
    total_staff: stats.totalStaff,
    total_revenue: metrics.total_revenue,
    avg_collection_rate: metrics.collection_rate,
    avg_attendance_rate: metrics.attendance_rate,
    avg_gpa: 0, // Would need backend endpoint
    enrollment_trend: [],
    revenue_trend: [],
  };
}

// ============================================================================
// SHARED RESOURCES (placeholder)
// ============================================================================

export interface SharedResourceData {
  resource_type: string;
  resource_name: string;
  shared_by: string;
  shared_with: string[];
  created_at: string;
}

export async function fetchSharedResources(
  _schoolIds?: string[]
): Promise<SharedResourceData[]> {
  const { data } = await backendApi.get<SharedResourceData[]>('/owner/shared-resources');
  return data;
}

// ============================================================================
// PRINCIPAL ASSIGNMENT (placeholder)
// ============================================================================

export interface AvailablePrincipal {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

export async function fetchAvailablePrincipals(
  organizationId: string
): Promise<AvailablePrincipal[]> {
  const { data } = await backendApi.get<AvailablePrincipal[]>(
    `/owner/organizations/${organizationId}/available-principals`
  );
  return data;
}

export async function assignPrincipal(
  schoolId: string,
  userId: string
): Promise<void> {
  await backendApi.post(`/owner/schools/${schoolId}/assign-principal`, { userId });
}

export async function invitePrincipal(
  schoolId: string,
  email: string,
  name: string,
  _invitedBy?: string | null
): Promise<void> {
  await backendApi.post(`/owner/schools/${schoolId}/invite-principal`, { email, name });
}

// ============================================================================
// SCHOOL CRUD (placeholder - would use admin endpoints)
// ============================================================================

export async function createSchool(
  organizationId: string,
  data: SchoolFormData
): Promise<{ id: string }> {
  const { data: result } = await backendApi.post<{ id: string }>(
    `/owner/organizations/${organizationId}/schools`,
    data
  );
  return result;
}

export async function updateSchool(
  schoolId: string,
  data: Partial<SchoolFormData>
): Promise<OrganizationSchool> {
  const { data: result } = await backendApi.patch<OrganizationSchool>(
    `/owner/schools/${schoolId}`,
    data
  );
  return result;
}

export async function deleteSchool(schoolId: string): Promise<void> {
  await backendApi.delete(`/owner/schools/${schoolId}`);
}

export async function suspendSchool(
  schoolId: string,
  suspend: boolean
): Promise<OrganizationSchool> {
  const { data } = await backendApi.patch<OrganizationSchool>(
    `/owner/schools/${schoolId}`,
    { status: suspend ? 'suspended' : 'active' }
  );
  return data;
}

// ============================================================================
// NETWORK DASHBOARD STATS
// ============================================================================

export interface NetworkDashboardStats {
  total_schools: number;
  total_students: number;
  total_staff: number;
  total_revenue: number;
  collection_rate: number;
  attendance_rate: number;
  active_subscriptions: number;
  schools_by_status: {
    active: number;
    suspended: number;
    pending: number;
  };
  recent_enrollments: number;
  monthly_revenue_trend: Array<{ month: string; amount: number }>;
}

export async function fetchNetworkDashboardStats(): Promise<NetworkDashboardStats> {
  const [stats, metrics] = await Promise.all([
    fetchNetworkStats(),
    fetchNetworkMetrics(),
  ]);
  
  return {
    total_schools: stats.totalSchools,
    total_students: stats.totalStudents,
    total_staff: stats.totalStaff,
    total_revenue: metrics.total_revenue,
    collection_rate: metrics.collection_rate,
    attendance_rate: metrics.attendance_rate,
    active_subscriptions: stats.totalSchools, // Simplified
    schools_by_status: {
      active: stats.totalSchools,
      suspended: 0,
      pending: 0,
    },
    recent_enrollments: 0,
    monthly_revenue_trend: [],
  };
}

// ============================================================================
// INSTITUTION MANAGEMENT
// ============================================================================

export interface TenantWithSchools {
  id: string;
  name: string;
  slug?: string;
  status: 'active' | 'suspended' | 'pending';
  schools: OrganizationSchool[];
  school_count: number;
  student_count: number;
  staff_count: number;
  created_at: string;
}

export interface CreateInstitutionData {
  name: string;
  slug?: string;
  admin_email: string;
  admin_name: string;
  plan_id?: string;
}

export async function fetchOwnerInstitutions(): Promise<TenantWithSchools[]> {
  const { data } = await backendApi.get<TenantWithSchools[]>('/owner/institutions');
  return data;
}

export async function createInstitution(
  data: CreateInstitutionData
): Promise<{ id: string }> {
  const { data: result } = await backendApi.post<{ id: string }>(
    '/owner/institutions',
    data
  );
  return result;
}
