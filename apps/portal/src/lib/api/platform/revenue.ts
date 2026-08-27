/**
 * Platform API — Revenue, Plan Catalog, DB-replacement helpers, Maintenance Mode (extended)
 */

import { backendApi } from '../backend-api-client';
import { fetchAllPlatformTenantRows } from './tenant-pages';
import { fetchAllFilteredAuditLogs } from './audit-log-pages';
import type { RateLimitConfig } from './types';
import { mapPlanCatalog, mapPlanFeatures, unwrapList, type BackendPlan } from './revenue-mappers';
import { normalizeMrrData, normalizeMonthlyRevenue, normalizeOutstanding, normalizeRevenueByCountry, normalizeRevenueByPlan, normalizeTopTenants } from './revenue-response';
import { requireCurrencyBuckets, requireExactWireMoney, requireRecord } from './exact-response';

// ============================================================================
// PLATFORM REVENUE
// ============================================================================

export type {
  CurrencyBucket,
  MrrData,
  MonthlyRevenueData,
  RevenueByPlanData,
  RevenueByCountryData,
  TopTenantData,
  OutstandingData,
} from './revenue-types';

import type { CurrencyBucket, MrrData, MonthlyRevenueData, RevenueByPlanData, RevenueByCountryData, TopTenantData, OutstandingData } from './revenue-types';

export async function fetchMrrData(): Promise<MrrData> {
  const { data } = await backendApi.get<unknown>('/platform/revenue/mrr');
  return normalizeMrrData(data);
}

export async function fetchMonthlyRevenue(): Promise<MonthlyRevenueData[]> {
  const { data } = await backendApi.get<unknown>('/platform/revenue/monthly');
  return normalizeMonthlyRevenue(data);
}

export async function fetchRevenueByPlan(): Promise<RevenueByPlanData[]> {
  const { data } = await backendApi.get<unknown>('/platform/revenue/by-plan');
  return normalizeRevenueByPlan(data);
}

export async function fetchRevenueByCountry(): Promise<RevenueByCountryData[]> {
  const { data } = await backendApi.get<unknown>('/platform/revenue/by-country');
  return normalizeRevenueByCountry(data);
}

export async function fetchTopPayingTenants(): Promise<TopTenantData[]> {
  const { data } = await backendApi.get<unknown>('/platform/revenue/top-tenants');
  return normalizeTopTenants(data);
}

export async function fetchOutstandingInvoices(): Promise<OutstandingData[]> {
  const { data } = await backendApi.get<unknown>('/platform/revenue/outstanding');
  return normalizeOutstanding(data);
}

// ============================================================================
// PLATFORM DASHBOARD (direct DB replacement helpers)
// ============================================================================

export interface PlatformDashboardMetrics {
  totalTenants: number;
  activeSubscriptions: number;
  totalActiveUsers: number;
  totalStudentsManaged: number;
  /**
   * Denominated in `revenueCurrency`. Tenants bill in different currencies, so
   * this figure is converted; currencies without a rate are listed in
   * `revenueUnconvertedCurrencies` and are NOT included in the number.
   */
  revenueThisMonth: string;
  revenueCurrency?: string;
  revenueByCurrency?: CurrencyBucket[];
  revenueMixedCurrency?: boolean;
  revenueUnconvertedCurrencies?: string[];
}

export interface PlatformDashboardTenant {
  id: string;
  name: string | null;
  type: string;
  subscription_plan: string | null;
  student_count: number;
  status: "active" | "suspended" | "inactive" | string;
  created_date: string;
}

export interface PlatformPaymentIssue {
  tenant_id: string;
  status: string;
  current_period_end: string;
  tenants?: { name?: string | null } | null;
}

export async function fetchPlatformDashboardMetrics(): Promise<PlatformDashboardMetrics> {
  const { data } = await backendApi.get<unknown>('/platform/dashboard/metrics');
  const row = requireRecord(data, 'platform dashboard metrics response');
  return {
    ...row,
    revenueThisMonth: requireExactWireMoney(
      row.revenueThisMonth,
      'revenueThisMonth',
    ),
    revenueByCurrency: requireCurrencyBuckets(
      row.revenueByCurrency,
      'revenueByCurrency',
    ),
  } as unknown as PlatformDashboardMetrics;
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
  // Canonical list route is GET /platform/tenants; '/platform/tenants/list'
  // matched the :id param route (id="list") and ParseUUIDPipe 400'd it, so the
  // whole directory failed to load.
  return fetchAllPlatformTenantRows<TenantDirectoryItem>();
}

export async function fetchTenantRegistryList(): Promise<TenantDirectoryItem[]> {
  // INV-CONTRACT-010: '/platform/tenants/registry-list' is not a route. It fell
  // through to `@Get('tenants/:id')` with id='registry-list', ParseUUIDPipe
  // rejected it, and every mount of the platform tenant directory 400'd — the
  // SAME shadowing already diagnosed for '/platform/tenants/list' seven lines
  // above. Both names now resolve to the one canonical paginated list route.
  return fetchAllPlatformTenantRows<TenantDirectoryItem>();
}

export async function platformSuspendTenant(tenantId: string): Promise<void> {
  // Realigned to the canonical PATCH /platform/tenants/:id (UpdateTenantDto
  // accepts status: 'suspended'); there is no dedicated /suspend sub-route.
  await backendApi.patch(`/platform/tenants/${tenantId}`, { status: 'suspended' });
}

export async function platformActivateTenant(tenantId: string): Promise<void> {
  // Realigned to PATCH /platform/tenants/:id with status: 'active'.
  await backendApi.patch(`/platform/tenants/${tenantId}`, { status: 'active' });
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
  return fetchAllFilteredAuditLogs<PlatformAuditLogEntry>(filters);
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
// PLAN CATALOG
// ============================================================================

export interface PlanCatalogItem {
  id: string;
  tier_name: string;
  display_name: string;
  description: string | null;
  monthly_price: string;
  annual_price: string;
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
  const { data } = await backendApi.get('/platform/plans');
  return mapPlanCatalog(unwrapList<BackendPlan>(data));
}

export async function fetchPlanFeatures(): Promise<PlanFeatureItem[]> {
  const { data } = await backendApi.get('/platform/plans');
  return mapPlanFeatures(unwrapList<BackendPlan>(data));
}

export async function deletePlanCatalogItem(planId: string): Promise<void> {
  // Plan deletion lives under the finance platform-writes controller.
  await backendApi.delete(`/finance/subscription-plans/${planId}`);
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
  // Canonical route is /platform/maintenance (not /maintenance-mode).
  const { data } = await backendApi.get<PlatformMaintenanceConfig>('/platform/maintenance');
  return data;
}

export async function updatePlatformMaintenanceMode(config: Partial<PlatformMaintenanceConfig>): Promise<void> {
  await backendApi.put('/platform/maintenance', config);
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
