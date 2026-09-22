/**
 * Owner API Service
 *
 * Handles school owner/network management, organization, schools directory, and stats.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * ARCHITECTURE: All data access goes through the NestJS backend (backendApi).
 * Pages should NEVER call Supabase directly - use these functions instead.
 */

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
  code?: string | null;
  address?: string | null;
  city?: string | null;
  postal_code?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  principal_name?: string | null;
  established_year?: number | null;
  created_at: string;
  updated_at: string;
}

/** Owner-editable organization profile fields (PATCH /owner/organizations/:id). */
export interface UpdateOrganizationInput {
  name?: string;
  code?: string;
  address?: string;
  city?: string;
  postal_code?: string;
  phone?: string;
  email?: string;
  website?: string;
  principal_name?: string;
  established_year?: number;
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
  organization_id: string;
  name: string;
  is_active: boolean | null;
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
  principal_name: string | null;
  student_count: number;
  staff_count: number;
  status: string;
}

export interface SchoolFormData {
  name: string;
  address: string;
  phone: string;
  email: string;
  school_type: string;
  level?: string;
  city?: string;
  country?: string;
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
  total_revenue: string;
  total_invoiced: string;
  /**
   * The denomination the two totals are in. The aggregate is narrowed to one
   * currency server-side; without this the console printed the sum under a
   * literal "$".
   */
  currency?: string | null;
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

// `null` on a metric below means NOT MEASURED — the analytics endpoint returned
// a placeholder rather than a figure computed from this tenant's data. It must
// render as "Not measured", never as 0 / 0% / 0.00 (INV-TRUTH-002). See
// analytics-measured-metrics.ts for which endpoint fabricates which field.
export interface SchoolComparisonData {
  school_id: string;
  school_name: string;
  student_count: number;
  staff_count: number;
  total_revenue: string | null;
  /** Denomination of total_revenue; null when the server did not state one. */
  currency?: string | null;
  collection_rate: number | null;
  attendance_rate: number | null;
  avg_gpa: number | null;
  active_plan: string | null;
}

export interface AggregatedReportData {
  total_schools: number;
  total_students: number;
  total_staff: number;
  total_revenue: string;
  avg_collection_rate: number;
  /** Denomination of total_revenue/revenue_trend; null when unstated. */
  currency?: string | null;
  avg_attendance_rate: number | null;
  avg_gpa: number | null;
  enrollment_trend: Array<{ month: string; count: number }>;
  revenue_trend: Array<{ month: string; amount: string }>;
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
  total_revenue: string;
  /** The unit `total_revenue` is in, as narrowed and stated by the server. */
  currency?: string | null;
  collection_rate: number;
  attendance_rate: number;
  // null = NOT MEASURED: no endpoint on this composed path reports these, and
  // a stand-in constant must not pose as one (INV-TRUTH-002).
  active_subscriptions: number | null;
  schools_by_status: {
    active: number;
    suspended: number;
    pending: number;
  } | null;
  recent_enrollments: number | null;
  monthly_revenue_trend: Array<{ month: string; amount: string }> | null;
}

// ============================================================================
// TYPES - PRINCIPAL ASSIGNMENT
// ============================================================================

export interface AvailablePrincipal {
  id: string;
  full_name: string | null;
  email: string | null;
}

export interface PrincipalInvitationResult {
  success: boolean;
  schoolId: string;
  principalId: string;
  staffId: string;
  invitationStatus: 'completed' | 'pending_reconciliation';
  reconciliationId?: string;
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
