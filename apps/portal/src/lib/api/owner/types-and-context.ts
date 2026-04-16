/**
 * Owner API Service
 *
 * Handles school owner/network management, organization, schools directory, and stats.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * ARCHITECTURE: All data access goes through the NestJS backend (backendApi).
 * Pages should NEVER call Supabase directly - use these functions instead.
 */

import { backendApi } from '../backendApi';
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
