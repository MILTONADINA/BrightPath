/**
 * Platform API — Revenue, Plan Catalog, DB-replacement helpers, Maintenance Mode (extended)
 */

import { backendApi } from '../backend-api-client';
import type { RateLimitConfig } from './types';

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
// PLAN CATALOG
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

/**
 * Shape returned by the backend `GET /platform/plans` endpoint. The backend
 * exposes plans as a single list (with embedded features/parameters) rather
 * than the separate plan-catalog / plan-features tables the UI was modelled on.
 */
interface BackendPlan {
  id: string;
  name?: string;
  description?: string | null;
  tier?: string;
  status?: string;
  pricing?: { monthly?: number; annual?: number };
  features?: Record<string, boolean>;
  parameters?: Record<string, number>;
  created_at?: string;
  updated_at?: string;
}

function unwrapList<T>(body: unknown): T[] {
  if (Array.isArray(body)) return body as T[];
  const inner = (body as { data?: unknown })?.data;
  return Array.isArray(inner) ? (inner as T[]) : [];
}

export async function fetchPlanCatalog(): Promise<PlanCatalogItem[]> {
  const { data } = await backendApi.get('/platform/plans');
  const plans = unwrapList<BackendPlan>(data);
  return plans.map((p, i) => ({
    id: p.id,
    tier_name: p.tier ?? '',
    display_name: p.name ?? p.tier ?? 'Plan',
    description: p.description ?? null,
    monthly_price: Number(p.pricing?.monthly) || 0,
    annual_price: Number(p.pricing?.annual) || 0,
    trial_days: 0,
    is_active: (p.status ?? 'active') === 'active',
    sort_order: i,
    metadata: null,
    created_at: p.created_at ?? '',
    updated_at: p.updated_at ?? '',
  }));
}

export async function fetchPlanFeatures(): Promise<PlanFeatureItem[]> {
  const { data } = await backendApi.get('/platform/plans');
  const plans = unwrapList<BackendPlan>(data);
  const features: PlanFeatureItem[] = [];
  for (const p of plans) {
    const featureKeys = Object.keys(p.features ?? {});
    for (const key of featureKeys) {
      features.push({
        id: `${p.id}:${key}`,
        plan_id: p.id,
        feature_key: key,
        is_enabled: Boolean(p.features?.[key]),
        limit_value:
          p.parameters?.[key] != null ? Number(p.parameters[key]) : null,
        metadata: null,
        created_at: p.created_at ?? '',
        updated_at: p.updated_at ?? '',
      });
    }
  }
  return features;
}

export async function deletePlanCatalogItem(planId: string): Promise<void> {
  // Backend exposes plan deletion under the finance platform-writes controller.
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
  const { data } = await backendApi.get<PlatformMaintenanceConfig>('/platform/maintenance-mode');
  return data;
}

export async function updatePlatformMaintenanceMode(config: Partial<PlatformMaintenanceConfig>): Promise<void> {
  await backendApi.put('/platform/maintenance-mode', config);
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
