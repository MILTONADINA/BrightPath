/**
 * Owner API Service
 *
 * Handles school owner/network management, organization, schools directory, and stats.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * ARCHITECTURE: All data access goes through the NestJS backend (backendApi).
 * Pages should NEVER call Supabase directly - use these functions instead.
 */

import { backendApi } from './backendApi';
import { prodConsole } from "@/lib/production-logger";

// ============================================================================
// TYPES - ORGANIZATION & CONTEXT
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

/** Returned by GET /owner/context - the current user's owner role context */
export interface OwnerContext {
  organization_id: string;
  organization_name: string;
  tenant_id: string;
  school_id: string | null;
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

/** Extended school stats returned by the dashboard overview endpoint */
export interface DashboardSchoolItem {
  id: string;
  name: string;
  location: string | null;
  school_type: string | null;
  principal_name: string | null;
  student_count: number;
  staff_count: number;
  status: string;
  created_at: string;
}

export interface SchoolFormData {
  name: string;
  address: string;
  phone: string;
  email: string;
  school_type: string;
}

// ============================================================================
// TYPES - STATS & METRICS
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

/** Dashboard-specific metrics (recent enrollments + per-school collection rates) */
export interface DashboardMetrics {
  recentEnrollments: number;
  collectionRates: Array<{
    schoolId: string;
    schoolName: string;
    rate: number;
  }>;
}

// ============================================================================
// TYPES - ANALYTICS
// ============================================================================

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

export interface SharedResourceData {
  resource_type: string;
  resource_name: string;
  shared_by: string;
  shared_with: string[];
  created_at: string;
}

// ============================================================================
// TYPES - DASHBOARD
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

// ============================================================================
// TYPES - PRINCIPAL ASSIGNMENT
// ============================================================================

export interface AvailablePrincipal {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
}

// ============================================================================
// TYPES - INSTITUTIONS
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

// ============================================================================
// TYPES - OWNER DASHBOARD (legacy compatibility)
// ============================================================================

export interface OwnerOrgViaRoles {
  school_id: string | null;
  organizations?: { name: string } | null;
}

// ============================================================================
// OWNER CONTEXT
// ============================================================================

/**
 * Fetch current owner's organization context.
 * Replaces direct Supabase queries to org_users/user_roles tables.
 * Backend endpoint: GET /owner/context
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Look up the user's owner role from user_roles or org_users
 * - Return organization_id, organization_name, tenant_id, school_id
 */
export async function fetchOwnerContext(): Promise<OwnerContext | null> {
  try {
    const { data } = await backendApi.get<OwnerContext>('/owner/context');
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch owner context:', error);
    return null;
  }
}

// ============================================================================
// ORGANIZATION
// ============================================================================

/**
 * Fetch organizations for current tenant.
 * Backend endpoint: GET /owner/organizations (exists)
 */
export async function fetchOwnerOrganization(): Promise<Organization | null> {
  const { data } = await backendApi.get<Organization[]>('/owner/organizations');
  return data?.[0] ?? null;
}

/**
 * Fetch organization by ID.
 * Backend endpoint: GET /owner/organizations/:id (exists)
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
 * Fetch all schools in an organization (basic list, no stats).
 * Backend endpoint: GET /owner/organizations/:id/schools (exists)
 */
export async function fetchOrganizationSchools(
  organizationId: string
): Promise<OrganizationSchool[]> {
  const { data } = await backendApi.get<OrganizationSchool[]>(
    `/owner/organizations/${organizationId}/schools`
  );
  return data;
}

/**
 * Fetch owner org via roles (compatibility shim).
 * Wraps fetchOwnerOrganization for legacy callers.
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
 *
 * NOTE: Backend needs to be enhanced to include:
 * - student_count (count of active students per school)
 * - staff_count (count of active staff per school)
 * - principal_name (from user_roles + profiles join)
 * - principal_id (from user_roles)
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
 * Replaces the RPC call `get_network_overview`.
 * Backend endpoint: GET /owner/dashboard/schools
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Return schools for the owner's tenant with:
 *   id, name, location, school_type, principal_name, student_count, staff_count, status, created_at
 * - Support optional search query parameter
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
 * Used by OwnerDashboard.tsx's "Network-Wide Metrics" card.
 * Backend endpoint: GET /owner/dashboard/metrics
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Count students enrolled in the last 3 months across all schools in tenant
 * - Calculate per-school fee collection rates (paid / total_amount from invoices)
 * - Return { recentEnrollments, collectionRates: [{schoolId, schoolName, rate}] }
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

// ============================================================================
// ANALYTICS - SCHOOL COMPARISON
// ============================================================================

/**
 * Fetch inter-school comparison data for NetworkAnalytics.tsx.
 * Backend endpoint: GET /owner/analytics/school-comparison (exists, needs enhancement)
 *
 * NOTE: Backend endpoint needs enhancement. Currently returns 0 for
 * total_revenue, collection_rate, attendance_rate, avg_gpa.
 * It should compute per-school:
 * - student_count (active students)
 * - staff_count (active staff)
 * - total_revenue (sum of paid_amount from invoices in date range)
 * - collection_rate (paid / total_amount from invoices in date range)
 * - attendance_rate (present / total from attendance_records in date range)
 * - avg_gpa (from grades + assessments in date range, converted to 4.0 scale)
 * - active_plan (from tenant_subscription -> plan_catalog.tier_name)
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
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Aggregate across all schools in the owner's tenant:
 *   total_schools, total_students (active), total_staff (active),
 *   total_revenue (sum paid_amount in date range),
 *   avg_collection_rate (paid / invoiced in date range),
 *   avg_attendance_rate (present / total records in date range),
 *   avg_gpa (from grades + assessments, 4.0 scale)
 * - Compute enrollment_trend: count of students per month (last 6 months) by admission_date
 * - Compute revenue_trend: sum of paid_amount per month (last 6 months) by paid_at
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
 *
 * NOTE: Backend needs implementation. It should:
 * - Query the materials table for is_shared=true rows within the tenant's schools
 * - Return resource_type, resource_name, shared_by (school_id), shared_with, created_at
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
 *
 * NOTE: Backend endpoint needs to be created. It should:
 * - Fetch all schools in the tenant (ordered by name)
 * - For each school, join user_roles (role='principal') + profiles to get
 *   principal_id, principal_name, principal_email
 * - Return SchoolWithPrincipal[]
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
 *
 * NOTE: Backend currently queries by designation containing 'principal'.
 * Should be enhanced to return all active staff profiles:
 * - id (profile id), full_name, email, phone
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
 *
 * The backend handles:
 * - Looking up the school's tenant_id
 * - Removing existing principal role for the school
 * - Creating new principal user_role entry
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
 *
 * The backend handles:
 * - Looking up the school's tenant_id
 * - Creating user_invitations record
 * - Sending invitation email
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

// ============================================================================
// SCHOOL CRUD
// ============================================================================

/**
 * Create a new school in an organization.
 * Backend endpoint: POST /owner/organizations/:id/schools (exists)
 */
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

/**
 * Update a school's details.
 * Backend endpoint: PATCH /owner/schools/:id (exists)
 */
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

/**
 * Delete a school.
 * Backend endpoint: DELETE /owner/schools/:id (exists)
 */
export async function deleteSchool(schoolId: string): Promise<void> {
  await backendApi.delete(`/owner/schools/${schoolId}`);
}

/**
 * Suspend or reactivate a school.
 * Backend endpoint: PATCH /owner/schools/:id (exists - sets status field)
 */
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
// NETWORK DASHBOARD STATS (composed)
// ============================================================================

/**
 * Fetch full network dashboard stats by composing multiple endpoints.
 * Used when a single comprehensive stats object is needed.
 */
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
    active_subscriptions: stats.totalSchools,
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
// INSTITUTIONS
// ============================================================================

/**
 * Fetch owner's institutions (sub-tenants).
 * Backend endpoint: GET /owner/institutions (exists)
 */
export async function fetchOwnerInstitutions(): Promise<TenantWithSchools[]> {
  const { data } = await backendApi.get<TenantWithSchools[]>(
    '/owner/institutions'
  );
  return data;
}

/**
 * Create a new institution (sub-tenant).
 * Backend endpoint: POST /owner/institutions (exists)
 */
export async function createInstitution(
  data: CreateInstitutionData
): Promise<{ id: string }> {
  const { data: result } = await backendApi.post<{ id: string }>(
    '/owner/institutions',
    data
  );
  return result;
}

// ============================================================================
// USAGE SNAPSHOTS
// ============================================================================

export interface UsageSnapshot {
  student_count: number;
  storage_gb: number;
}

export async function fetchLatestUsageSnapshot(): Promise<UsageSnapshot> {
  try {
    const { data } = await backendApi.get<UsageSnapshot>('/owner/usage/latest');
    return data;
  } catch {
    return { student_count: 0, storage_gb: 0 };
  }
}

export async function fetchUsageHistory(tenantId: string): Promise<Array<{
  snapshot_date: string;
  active_students: number;
  active_staff: number;
  storage_used_mb: number;
}>> {
  const { data } = await backendApi.get('/owner/usage/history', {
    params: { tenantId, limit: 6 },
  });
  return data;
}

export async function fetchUsageMetrics(): Promise<{
  studentsCount: number;
  staffCount: number;
  storageUsedMb: number;
}> {
  const { data } = await backendApi.get('/owner/usage/metrics');
  return data;
}

export async function fetchTenantPlanCode(): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ planCode: string | null }>('/owner/plan-code');
    return data.planCode;
  } catch {
    return null;
  }
}

// ============================================================================
// PLAN INSTANCES (owner-level)
// ============================================================================

export interface OwnerPlanInstance {
  id: string;
  tenant_id?: string;
  organization_id?: string;
  template_id?: string;
  template_snapshot?: Record<string, unknown>;
  status: string;
  effective_date?: string;
  end_date?: string;
  cadence: string;
  monthly_price?: number;
  annual_price?: number;
  created_at?: string;
  updated_at?: string;
  template?: { name?: string };
  organizations?: { name: string } | null;
  tenants?: { name: string } | null;
}

export async function fetchActivePlanInstances(): Promise<OwnerPlanInstance[]> {
  const { data } = await backendApi.get<OwnerPlanInstance[]>('/owner/plan-instances', {
    params: { status: 'active' },
  });
  return data;
}

export async function fetchAllPlanInstances(limit = 100): Promise<OwnerPlanInstance[]> {
  const { data } = await backendApi.get<OwnerPlanInstance[]>('/owner/plan-instances', {
    params: { limit },
  });
  return data;
}

export async function generateOverageInvoice(params: {
  tenantId: string;
  items: Array<{ description: string; quantity: number; unit_price: number; amount: number }>;
}): Promise<unknown> {
  const { data } = await backendApi.post('/owner/billing/overage-invoice', params);
  return data;
}

export async function generateBulkInvoice(params: {
  planInstanceId: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
}): Promise<{ invoiceId?: string }> {
  const { data } = await backendApi.post<{ invoiceId?: string }>(
    '/owner/billing/generate-invoice',
    params
  );
  return data;
}

// ============================================================================
// PLAN TEMPLATES
// ============================================================================

export interface PlanTemplateRow {
  id: string;
  name: string;
  status: string;
  pricing: Record<string, unknown>;
  features: Record<string, unknown>;
  parameters: Record<string, unknown>;
  version: number;
  created_at: string;
  updated_at: string;
}

export async function fetchPlanTemplates(): Promise<PlanTemplateRow[]> {
  const { data } = await backendApi.get<PlanTemplateRow[]>('/owner/plan-templates');
  return data;
}

// ============================================================================
// AUDIT LOGS (owner-level)
// ============================================================================

export async function fetchOwnerAuditLogs(limit = 20): Promise<Array<{
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  user_id: string;
  tenant_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}>> {
  const { data } = await backendApi.get('/owner/audit-logs', {
    params: { limit },
  });
  return data;
}

// ============================================================================
// UPGRADE REQUESTS
// ============================================================================

export interface UpgradeRequest {
  id: string;
  status: string;
  reason: string | null;
  created_at: string;
  tenant?: { name: string } | null;
  requested_template?: { name: string } | null;
}

export async function fetchUpgradeRequests(): Promise<UpgradeRequest[]> {
  const { data } = await backendApi.get<UpgradeRequest[]>('/owner/upgrade-requests');
  return data;
}

export async function reviewUpgradeRequest(
  requestId: string,
  action: 'approve' | 'reject'
): Promise<void> {
  await backendApi.post(`/owner/upgrade-requests/${requestId}/review`, { action });
}

// ============================================================================
// PRINCIPAL TRANSFER REQUESTS (owner-level)
// ============================================================================

export async function fetchEligiblePrincipals(
  schoolId: string
): Promise<Array<{ id: string; full_name: string; email: string }>> {
  const { data } = await backendApi.get(`/owner/schools/${schoolId}/eligible-principals`);
  return data;
}

export async function requestPrincipalTransfer(params: {
  schoolId: string;
  currentPrincipalId?: string;
  requestedPrincipalId: string;
  reason?: string;
}): Promise<void> {
  await backendApi.post('/owner/principal-transfer-requests', params);
}

