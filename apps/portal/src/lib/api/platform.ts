/**
 * Platform API Service
 * 
 * Handles platform-level (super admin) operations for multi-tenant management
 * Migrated to Backend API (ARCH-001)
 */

import { backendApi } from './backend-api-client';

// ============================================================================
// TYPES
// ============================================================================

export interface PlatformStats {
    totalTenants: number;
    activeTenants: number;
    totalUsers: number;
    monthlyRevenue: number;
}

export interface Tenant {
    id: string;
    name: string;
    domain?: string;
    status: string;
    plan?: string;
    created_at?: string;
    subscription_ends_at?: string;
    settings?: Record<string, unknown>;
    features?: Record<string, unknown>;
    subscription_tier?: string;
}

export interface SupportTicket {
    id: string;
    tenant_id: string;
    subject: string;
    description?: string;
    status: string;
    priority?: string;
    created_at?: string;
    updated_at?: string;
    tenants?: { name: string };
    name?: string; // Sometimes flattened from join
    tenant_name?: string; // From backend join
}

export interface SubscriptionPlan {
    id: string;
    name: string;
    price: number;
    billing_period: string;
    features?: string[];
    is_active: boolean;
}

export interface AuditLogEntry {
    id: string;
    action: string;
    entity_type?: string;
    entity_id?: string;
    user_id?: string;
    tenant_id?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}

export interface ScheduledJob {
    id: string;
    name: string;
    schedule: string;
    last_run?: string;
    next_run?: string;
    status: string;
    config?: Record<string, unknown>;
}

// ============================================================================
// PLATFORM DASHBOARD
// ============================================================================

/**
 * Fetch platform-wide stats
 */
export async function fetchPlatformStats(): Promise<PlatformStats> {
    const { data } = await backendApi.get<PlatformStats>('/platform/stats');
    return data;
}

// ============================================================================
// TENANT MANAGEMENT
// ============================================================================

/**
 * Fetch all tenants
 */
export async function fetchTenants(): Promise<Tenant[]> {
    const { data } = await backendApi.get<Tenant[]>('/platform/tenants');
    return data;
}

/**
 * Fetch tenant by ID
 */
export async function fetchTenantById(id: string): Promise<Tenant | null> {
    const { data } = await backendApi.get<Tenant>(`/platform/tenants/${id}`);
    return data;
}

/**
 * Update tenant
 */
export async function updateTenant(id: string, tenant: Partial<Tenant>) {
    await backendApi.patch(`/platform/tenants/${id}`, tenant);
}

/**
 * Fetch tenant analytics
 */
export async function fetchTenantAnalytics(tenantId: string) {
    const { data } = await backendApi.get<{ studentCount: number; staffCount: number; classCount: number }>(`/platform/tenants/${tenantId}/analytics`);
    return data;
}

// ============================================================================
// SUBSCRIPTION & BILLING
// ============================================================================

/**
 * Fetch subscription plans
 */
export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
    const { data } = await backendApi.get<SubscriptionPlan[]>('/platform/subscription-plans');
    return data;
}

/**
 * Create or update subscription plan
 */
export async function upsertSubscriptionPlan(plan: Partial<SubscriptionPlan>) {
    await backendApi.post('/platform/subscription-plans', plan);
}

/**
 * Fetch platform revenue
 */
export async function fetchPlatformRevenue(startDate: string, endDate: string) {
    const { data } = await backendApi.get<number>('/platform/revenue', {
        params: { startDate, endDate }
    });
    return data;
}

// ============================================================================
// SUPPORT TICKETS
// ============================================================================

/**
 * Fetch support tickets
 */
export async function fetchSupportTickets(status?: string): Promise<SupportTicket[]> {
    const { data } = await backendApi.get<SupportTicket[]>('/platform/support-tickets', {
        params: { status }
    });
    return data;
}

/**
 * Update support ticket
 */
export async function updateSupportTicket(id: string, ticket: Partial<SupportTicket>) {
    await backendApi.patch(`/platform/support-tickets/${id}`, ticket);
}

// ============================================================================
// AUDIT LOGS
// ============================================================================

/**
 * Fetch platform audit logs
 */
export async function fetchPlatformAuditLogs(limit = 100): Promise<AuditLogEntry[]> {
    const { data } = await backendApi.get<AuditLogEntry[]>('/platform/audit-logs', {
        params: { limit }
    });
    return data;
}

/**
 * Fetch security audit logs
 */
export async function fetchSecurityAuditLogs(limit = 100) {
    const { data } = await backendApi.get<AuditLogEntry[]>('/platform/audit-logs/security', {
        params: { limit }
    });
    return data;
}

// ============================================================================
// SCHEDULED JOBS
// ============================================================================

/**
 * Fetch scheduled jobs
 */
export async function fetchScheduledJobs(): Promise<ScheduledJob[]> {
    const { data } = await backendApi.get<ScheduledJob[]>('/platform/scheduled-jobs');
    return data;
}

/**
 * Update scheduled job
 */
export async function updateScheduledJob(id: string, job: Partial<ScheduledJob>) {
    await backendApi.patch(`/platform/scheduled-jobs/${id}`, job);
}

// ============================================================================
// SYSTEM HEALTH
// ============================================================================

/**
 * Fetch system health metrics
 */
export async function fetchSystemHealth() {
    const { data } = await backendApi.get<{ database: string; storage: string; functions: string; lastChecked: string }>('/platform/system/health');
    return data;
}

/**
 * Fetch live activity feed
 */
export async function fetchLiveActivityFeed(limit = 50) {
    const { data } = await backendApi.get<AuditLogEntry[]>('/platform/system/activity', {
        params: { limit }
    });
    return data;
}

// ============================================================================
// PRINCIPAL TRANSFER REQUESTS
// ============================================================================

export interface TransferRequestPrincipal {
    full_name: string;
    email: string;
}

export interface TransferRequest {
    id: string;
    tenant_id: string;
    tenant_name: string;
    from_principal_id: string;
    to_principal_id: string;
    from_principal: TransferRequestPrincipal;
    to_principal: TransferRequestPrincipal;
    reason: string;
    effective_date: string;
    status: string;
    approved_by?: string | null;
    approved_at?: string | null;
    created_at: string;
}

export interface ReviewTransferRequestPayload {
    action: 'approve' | 'reject';
    reason?: string;
}

export interface ReviewTransferRequestResponse {
    success: boolean;
    status: string;
    message: string;
}

/**
 * Fetch all principal transfer requests
 */
export async function fetchTransferRequests(): Promise<TransferRequest[]> {
    const { data } = await backendApi.get<TransferRequest[]>('/platform/transfer-requests');
    return data;
}

/**
 * Review (approve/reject) a principal transfer request
 */
export async function reviewTransferRequest(
    requestId: string,
    payload: ReviewTransferRequestPayload
): Promise<ReviewTransferRequestResponse> {
    const { data } = await backendApi.post<ReviewTransferRequestResponse>(
        `/platform/transfer-requests/${requestId}/review`,
        payload
    );
    return data;
}

// ============================================================================
// TENANT SUBSCRIPTIONS
// ============================================================================

export interface TenantSubscription {
    id: string;
    tenant_id: string;
    plan_id?: string | null;
    status: string;
    current_period_start?: string | null;
    current_period_end?: string | null;
    cancel_at_period_end?: boolean;
    trial_ends_at?: string | null;
    cancelled_at?: string | null;
    created_at?: string;
    updated_at?: string;
    plan_catalog?: SubscriptionPlan | null;
}

export interface UpsertTenantSubscriptionPayload {
    plan_id: string;
    status?: string;
}

/**
 * Fetch tenant subscription
 */
export async function fetchTenantSubscription(tenantId: string): Promise<TenantSubscription | null> {
    const { data } = await backendApi.get<TenantSubscription | null>(`/platform/tenants/${tenantId}/subscription`);
    return data;
}

/**
 * Create or update tenant subscription
 */
export async function upsertTenantSubscription(
    tenantId: string,
    payload: UpsertTenantSubscriptionPayload
): Promise<TenantSubscription> {
    const { data } = await backendApi.post<TenantSubscription>(
        `/platform/tenants/${tenantId}/subscription`,
        payload
    );
    return data;
}



// ============================================================================
// PLANS
// ============================================================================

import { PlanTemplate } from "@/types/common";

export async function fetchAllPlans(): Promise<PlanTemplate[]> {
  const { data } = await backendApi.get<PlanTemplate[]>('/platform/plans');
  return data;
}

// ============================================================================
// API KEYS
// ============================================================================

export interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  permissions: string[];
  last_used_at: string | null;
  created_at: string;
  expires_at: string | null;
  is_active: boolean;
  usage_count: number;
}

export async function fetchApiKeys(): Promise<ApiKey[]> {
  const { data } = await backendApi.get<ApiKey[]>('/platform/api-keys');
  return data;
}

export async function saveApiKeys(keys: ApiKey[]): Promise<void> {
  await backendApi.put('/platform/api-keys', { keys });
}

// ============================================================================
// CHANGELOG
// ============================================================================

export interface ChangelogEntry {
  id: string;
  version: string;
  title: string;
  content: string;
  type: 'feature' | 'improvement' | 'bugfix' | 'security';
  is_published: boolean;
  published_at?: string;
  created_at: string;
}

export async function fetchChangelogEntries(): Promise<ChangelogEntry[]> {
  const { data } = await backendApi.get<ChangelogEntry[]>('/platform/changelog');
  return data;
}

export async function saveChangelogEntries(entries: ChangelogEntry[]): Promise<void> {
  await backendApi.put('/platform/changelog', { entries });
}

// ============================================================================
// MAINTENANCE MODE
// ============================================================================

export interface MaintenanceConfig {
  enabled: boolean;
  message?: string;
  scheduled_at?: string;
  expected_duration_minutes?: number;
  allowed_ips?: string[];
}

export async function fetchMaintenanceConfig(): Promise<MaintenanceConfig> {
  const { data } = await backendApi.get<MaintenanceConfig>('/platform/maintenance');
  return data;
}

export async function saveMaintenanceConfig(config: MaintenanceConfig): Promise<void> {
  await backendApi.put('/platform/maintenance', config);
}

// ============================================================================
// HOD AUDIT
// ============================================================================

export interface OrphanedHOD {
  id: string;
  user_id: string;
  full_name: string;
  email?: string;
  department_id?: string;
}

export interface DepartmentOption {
  id: string;
  name: string;
  has_hod: boolean;
}

export async function fetchOrphanedHODs(_tenantId: string): Promise<OrphanedHOD[]> {
  const { data } = await backendApi.get<OrphanedHOD[]>('/platform/hod-audit/orphaned');
  return data;
}

export async function fetchDepartmentsForAudit(_tenantId: string): Promise<DepartmentOption[]> {
  const { data } = await backendApi.get<DepartmentOption[]>('/platform/departments');
  return data;
}

export async function assignHodToDepartment(
  hodId: string,
  departmentId: string
): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    '/platform/hod-audit/assign',
    { hodId, departmentId }
  );
  return data;
}

// ============================================================================
// PLATFORM DASHBOARD
// ============================================================================

export interface PlatformMetrics {
  total_tenants: number;
  active_tenants: number;
  total_students: number;
  total_staff: number;
  total_revenue: number;
  mrr: number;
  arr: number;
  churn_rate: number;
  growth_rate: number;
}

export interface TenantRow {
  id: string;
  name: string;
  slug?: string;
  plan?: string;
  status: 'active' | 'suspended' | 'pending';
  student_count: number;
  staff_count: number;
  created_at: string;
  subscription_end?: string;
}

export interface PaymentIssuesData {
  tenant_id: string;
  tenant_name: string;
  issue_type: 'overdue' | 'failed' | 'cancelled';
  amount: number;
  due_date: string;
  days_overdue?: number;
}

export interface QuotaBreach {
  tenant_id: string;
  tenant_name: string;
  resource: string;
  limit: number;
  current: number;
  percentage: number;
}

export async function fetchPlatformMetrics(): Promise<PlatformMetrics> {
  const { data } = await backendApi.get<PlatformMetrics>('/platform/metrics');
  return data;
}

export async function fetchPlatformTenantsList(
  searchQuery?: string
): Promise<TenantRow[]> {
  const { data } = await backendApi.get<TenantRow[]>('/platform/tenants', {
    params: searchQuery ? { search: searchQuery } : undefined,
  });
  return data;
}

export async function fetchPaymentIssues(): Promise<PaymentIssuesData[]> {
  const { data } = await backendApi.get<PaymentIssuesData[]>('/platform/payment-issues');
  return data;
}

export async function fetchQuotaBreaches(): Promise<QuotaBreach[]> {
  const { data } = await backendApi.get<QuotaBreach[]>('/platform/quota-breaches');
  return data;
}

// ============================================================================
// TENANT DIRECTORY
// ============================================================================

export interface TenantDirectoryEntry {
  id: string;
  name: string;
  slug?: string;
  status: 'active' | 'suspended' | 'pending';
  plan?: string;
  school_count: number;
  student_count: number;
  staff_count: number;
  subscription_end?: string;
  created_at: string;
}

export interface TenantRegistryEntry extends TenantDirectoryEntry {
  admin_email?: string;
  admin_name?: string;
  last_login?: string;
  revenue_mtd?: number;
}

export async function fetchTenantsForDirectory(): Promise<TenantDirectoryEntry[]> {
  const { data } = await backendApi.get<TenantDirectoryEntry[]>('/platform/tenants/directory');
  return data;
}

export async function fetchTenantRegistry(): Promise<TenantRegistryEntry[]> {
  const { data } = await backendApi.get<TenantRegistryEntry[]>('/platform/tenants/registry');
  return data;
}

export async function suspendTenant(tenantId: string): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    `/platform/tenants/${tenantId}/suspend`
  );
  return data;
}

export async function activateTenant(tenantId: string): Promise<{ success: boolean }> {
  const { data } = await backendApi.post<{ success: boolean }>(
    `/platform/tenants/${tenantId}/activate`
  );
  return data;
}

export interface TenantPrincipal {
  id: string;
  name: string;
  email: string;
  role: string;
}

export async function fetchTenantPrincipal(tenantId: string): Promise<TenantPrincipal | null> {
  const { data } = await backendApi.get<TenantPrincipal | null>(
    `/platform/tenants/${tenantId}/principal`
  );
  return data;
}

// ============================================================================
// UNIQUE PLATFORM EXPORTS
// ============================================================================

export async function fetchTenantsWithPlans(): Promise<Tenant[]> {
  const { data } = await backendApi.get<Tenant[]>('/platform/tenants?include=plan');
  return data;
}

export interface AuditLogFilters {
  action?: string;
  entity_type?: string;
  tenant_id?: string;
  user_id?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export interface FilteredAuditLogEntry extends AuditLogEntry {
  tenants?: { name: string };
  profiles?: { full_name: string };
}

export async function fetchFilteredAuditLogs(filters: AuditLogFilters): Promise<FilteredAuditLogEntry[]> {
  const { data } = await backendApi.get<FilteredAuditLogEntry[]>('/platform/audit-logs/filtered', {
    params: filters,
  });
  return data;
}

export async function fetchAuditLogActions(): Promise<string[]> {
  const { data } = await backendApi.get<string[]>('/platform/audit-logs/actions');
  return data;
}

export async function fetchAuditLogEntityTypes(): Promise<string[]> {
  const { data } = await backendApi.get<string[]>('/platform/audit-logs/entity-types');
  return data;
}

// ============================================================================
// RATE LIMITS
// ============================================================================

export interface RateLimitConfig {
  id: string;
  endpoint_key: string;
  max_requests: number;
  window_seconds: number;
  scope: 'ip' | 'tenant' | 'user';
  description?: string;
  created_at: string;
  updated_at: string;
}

export async function fetchRateLimitConfigs(): Promise<RateLimitConfig[]> {
  const { data } = await backendApi.get<RateLimitConfig[]>('/platform/rate-limits');
  return data;
}

export async function updateRateLimitConfig(id: string, config: Partial<RateLimitConfig>): Promise<RateLimitConfig> {
  const { data } = await backendApi.patch<RateLimitConfig>(`/platform/rate-limits/${id}`, config);
  return data;
}

// ============================================================================
// ONBOARDING STATUS
// ============================================================================

export interface TenantOnboarding {
  tenant_id: string;
  tenant_name: string;
  steps_completed: string[];
  total_steps: number;
  completion_percentage: number;
  last_activity?: string;
}

export async function fetchTenantsOnboardingStatus(): Promise<TenantOnboarding[]> {
  const { data } = await backendApi.get<TenantOnboarding[]>('/platform/onboarding-status');
  return data;
}

// ============================================================================
// CUSTOM REPORTS
// ============================================================================

export interface ReportDefinition {
  id: string;
  name: string;
  description?: string;
  query_type: string;
  parameters: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export async function fetchCustomReports(): Promise<ReportDefinition[]> {
  const { data } = await backendApi.get<ReportDefinition[]>('/platform/custom-reports');
  return data;
}

export async function saveCustomReport(report: ReportDefinition): Promise<ReportDefinition> {
  const { data } = await backendApi.post<ReportDefinition>('/platform/custom-reports', report);
  return data;
}

export async function deleteCustomReport(reportId: string): Promise<void> {
  await backendApi.delete(`/platform/custom-reports/${reportId}`);
}

// ============================================================================
// PLATFORM REVENUE
// ============================================================================

export interface MrrData {
  current_mrr: number;
  previous_mrr: number;
  growth_rate: number;
  projected_arr: number;
}

export interface MonthlyRevenueData {
  month: string;
  revenue: number;
  new_revenue: number;
  churned_revenue: number;
}

export interface RevenueByPlanData {
  plan_name: string;
  plan_id: string;
  revenue: number;
  subscriber_count: number;
  percentage: number;
}

export interface RevenueByCountryData {
  country: string;
  country_code: string;
  revenue: number;
  tenant_count: number;
  percentage: number;
}

export interface TopTenantData {
  tenant_id: string;
  tenant_name: string;
  revenue: number;
  plan: string;
  joined_date: string;
}

export interface OutstandingData {
  tenant_id: string;
  tenant_name: string;
  amount: number;
  due_date: string;
  days_overdue: number;
  invoice_count: number;
}

export async function fetchMrrData(): Promise<MrrData> {
  const { data } = await backendApi.get<MrrData>('/platform/revenue/mrr');
  return data;
}

export async function fetchMonthlyRevenue(): Promise<MonthlyRevenueData[]> {
  const { data } = await backendApi.get<MonthlyRevenueData[]>('/platform/revenue/monthly');
  return data;
}

export async function fetchRevenueByPlan(): Promise<RevenueByPlanData[]> {
  const { data } = await backendApi.get<RevenueByPlanData[]>('/platform/revenue/by-plan');
  return data;
}

export async function fetchRevenueByCountry(): Promise<RevenueByCountryData[]> {
  const { data } = await backendApi.get<RevenueByCountryData[]>('/platform/revenue/by-country');
  return data;
}

export async function fetchTopPayingTenants(): Promise<TopTenantData[]> {
  const { data } = await backendApi.get<TopTenantData[]>('/platform/revenue/top-tenants');
  return data;
}

export async function fetchOutstandingInvoices(): Promise<OutstandingData[]> {
  const { data } = await backendApi.get<OutstandingData[]>('/platform/revenue/outstanding');
  return data;
}

// ============================================================================
// CUSTOM REPORT EXECUTION
// ============================================================================

export interface CustomReportResult {
  columns: string[];
  rows: Record<string, unknown>[];
  total_rows: number;
  execution_time_ms: number;
}

export async function runCustomReport(
  reportId: string,
  parameters?: Record<string, unknown>
): Promise<CustomReportResult> {
  const { data } = await backendApi.post<CustomReportResult>(
    `/platform/custom-reports/${reportId}/run`,
    { parameters }
  );
  return data;
}

// ============================================================================
// PLATFORM DASHBOARD (direct DB replacement helpers)
// ============================================================================

export interface PlatformDashboardMetrics {
  totalTenants: number;
  totalActiveUsers: number;
  totalStudentsManaged: number;
  revenueThisMonth: number;
}

export interface PlatformDashboardTenant {
  id: string;
  name: string | null;
  type: string;
  subscription_plan: string | null;
  student_count: number;
  status: string;
  created_date: string;
}

export interface PlatformPaymentIssue {
  tenant_id: string;
  status: string;
  current_period_end: string;
  tenants?: { name?: string | null } | null;
}

export async function fetchPlatformDashboardMetrics(): Promise<PlatformDashboardMetrics> {
  const { data } = await backendApi.get<PlatformDashboardMetrics>('/platform/dashboard/metrics');
  return data;
}

export async function fetchPlatformDashboardTenants(searchQuery?: string): Promise<PlatformDashboardTenant[]> {
  const { data } = await backendApi.get<PlatformDashboardTenant[]>('/platform/dashboard/tenants', {
    params: searchQuery ? { search: searchQuery } : undefined,
  });
  return data;
}

export async function fetchPlatformPaymentIssues(): Promise<{ count: number; tenants: PlatformPaymentIssue[] }> {
  const { data } = await backendApi.get<{ count: number; tenants: PlatformPaymentIssue[] }>('/platform/dashboard/payment-issues');
  return data;
}

// ============================================================================
// TENANT DIRECTORY (direct DB replacement helpers)
// ============================================================================

export interface TenantDirectoryItem {
  id: string;
  name: string | null;
  country_code: string | null;
  currency: string | null;
  institution_level: string | null;
  created_at: string;
  active?: boolean | null;
}

export async function fetchTenantDirectoryList(): Promise<TenantDirectoryItem[]> {
  const { data } = await backendApi.get<TenantDirectoryItem[]>('/platform/tenants/list');
  return data;
}

export async function fetchTenantRegistryList(): Promise<TenantDirectoryItem[]> {
  const { data } = await backendApi.get<TenantDirectoryItem[]>('/platform/tenants/registry-list');
  return data;
}

export async function platformSuspendTenant(tenantId: string): Promise<void> {
  await backendApi.post(`/platform/tenants/${tenantId}/suspend`);
}

export async function platformActivateTenant(tenantId: string): Promise<void> {
  await backendApi.post(`/platform/tenants/${tenantId}/activate`);
}

export async function fetchTenantPrincipalUser(tenantId: string): Promise<{ id: string; full_name: string } | null> {
  const { data } = await backendApi.get<{ id: string; full_name: string } | null>(`/platform/tenants/${tenantId}/principal-user`);
  return data;
}

// ============================================================================
// AUDIT LOGS (direct DB replacement helpers)
// ============================================================================

export interface PlatformAuditLogEntry {
  id: string;
  tenant_id: string;
  user_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  metadata: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface PlatformAuditLogFilters {
  action?: string;
  entity_type?: string;
  tenant_id?: string;
  user_id?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
}

export async function fetchPlatformAuditLogsFiltered(filters: PlatformAuditLogFilters): Promise<PlatformAuditLogEntry[]> {
  const { data } = await backendApi.get<PlatformAuditLogEntry[]>('/platform/audit-logs/search', {
    params: filters,
  });
  return data;
}

export async function fetchAuditLogUniqueActions(): Promise<string[]> {
  const { data } = await backendApi.get<string[]>('/platform/audit-logs/actions');
  return data;
}

export async function fetchAuditLogUniqueEntityTypes(): Promise<string[]> {
  const { data } = await backendApi.get<string[]>('/platform/audit-logs/entity-types');
  return data;
}

// ============================================================================
// SUBSCRIPTION / PLAN CATALOG (direct DB replacement helpers)
// ============================================================================

export interface PlanCatalogItem {
  id: string;
  tier_name: string;
  display_name: string;
  description: string | null;
  monthly_price: number;
  annual_price: number;
  trial_days: number;
  is_active: boolean;
  sort_order: number;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface PlanFeatureItem {
  id: string;
  plan_id: string;
  feature_key: string;
  is_enabled: boolean;
  limit_value: number | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export async function fetchPlanCatalog(): Promise<PlanCatalogItem[]> {
  const { data } = await backendApi.get<PlanCatalogItem[]>('/platform/plan-catalog');
  return data;
}

export async function fetchPlanFeatures(): Promise<PlanFeatureItem[]> {
  const { data } = await backendApi.get<PlanFeatureItem[]>('/platform/plan-features');
  return data;
}

export async function deletePlanCatalogItem(planId: string): Promise<void> {
  await backendApi.delete(`/platform/plan-catalog/${planId}`);
}

// ============================================================================
// NETWORK MANAGEMENT (direct DB replacement helpers)
// ============================================================================

export interface Network {
  id: string;
  name: string;
  description?: string | null;
  created_at: string;
  network_users?: { count: number }[];
}

export async function createNetwork(input: { name: string; description?: string }): Promise<Network> {
  const { data } = await backendApi.post<Network>('/platform/networks', input);
  return data;
}

export async function fetchNetworks(): Promise<Network[]> {
  const { data } = await backendApi.get<Network[]>('/platform/networks');
  return data;
}

// ============================================================================
// MAINTENANCE MODE (direct DB replacement helpers)
// ============================================================================

export interface PlatformMaintenanceConfig {
  id?: string;
  enabled: boolean;
  message: string;
  scheduled_start?: string;
  scheduled_end?: string;
  allowed_ips?: string[];
  updated_at?: string;
  updated_by?: string;
}

export async function fetchPlatformMaintenanceMode(): Promise<PlatformMaintenanceConfig> {
  const { data } = await backendApi.get<PlatformMaintenanceConfig>('/platform/maintenance-mode');
  return data;
}

export async function updatePlatformMaintenanceMode(config: Partial<PlatformMaintenanceConfig>): Promise<void> {
  await backendApi.put('/platform/maintenance-mode', config);
}

// ============================================================================
// PLATFORM LAYOUT (role check)
// ============================================================================

export async function checkPlatformAdminRole(userId: string): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ isPlatformAdmin: boolean }>(`/platform/check-admin/${userId}`);
    return data.isPlatformAdmin;
  } catch {
    return false;
  }
}

// ============================================================================
// RATE LIMIT CONFIG (direct DB replacement helpers)
// ============================================================================

export async function fetchRateLimitConfigsList(): Promise<RateLimitConfig[]> {
  const { data } = await backendApi.get<RateLimitConfig[]>('/platform/rate-limits');
  return data;
}

export async function updateRateLimitConfigById(id: string, updates: Partial<RateLimitConfig>): Promise<void> {
  await backendApi.patch(`/platform/rate-limits/${id}`, updates);
}
