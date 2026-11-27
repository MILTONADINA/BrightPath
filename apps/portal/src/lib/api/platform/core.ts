/**
 * Platform API — Core operations (dashboard, tenants, subscriptions, support, audit, jobs, health)
 */

import { backendApi } from '../backend-api-client';
import type {
  PlatformStats, Tenant, SupportTicket, SupportTicketPage, SubscriptionPlan,
  AuditLogEntry, SecurityAuditEvent, ScheduledJob, TransferRequest,
  ReviewTransferRequestPayload, ReviewTransferRequestResponse,
  TenantSubscription,
  TenantAnalyticsComparisonRow,
  PlatformRevenueTotal,
} from './types';
import type { UpsertSubscriptionPlanInput } from '../financial/subscription-management';
import { PlanTemplate } from "@/types/common";
import { fetchBoundedRows } from '../bounded-rows';
import { fetchAllPlatformTenantRows } from './tenant-pages';
import {
  normalizePlanTemplates,
  normalizePlatformRevenue,
  normalizePlatformStats,
  normalizeSubscriptionPlans,
  normalizeTenantAnalyticsComparison,
} from './core-money-response';

// Dashboard
export async function fetchPlatformStats(): Promise<PlatformStats> {
    const { data } = await backendApi.get<unknown>('/platform/stats');
    return normalizePlatformStats(data);
}

// Tenant Management
export async function fetchTenants(): Promise<Tenant[]> {
    return fetchAllPlatformTenantRows<Tenant>();
}

export async function fetchTenantById(id: string): Promise<Tenant | null> {
    const { data } = await backendApi.get<Tenant>(`/platform/tenants/${id}`);
    return data;
}

/**
 * Fields PATCH /platform/tenants/:id still accepts (feature 36). Domain,
 * status and plan tier are separate catalogued operations: domain claims
 * (FR-021), restrict/lift (FR-022) and approved subscription terms (FR-006).
 */
export type PlatformTenantUpdate = Pick<Partial<Tenant>, 'name' | 'country_code'>;

export async function updateTenant(id: string, tenant: PlatformTenantUpdate) {
    const payload: PlatformTenantUpdate = {};
    if (tenant.name !== undefined) payload.name = tenant.name;
    if (tenant.country_code !== undefined) payload.country_code = tenant.country_code;
    await backendApi.patch(`/platform/tenants/${id}`, payload);
}

export async function fetchTenantAnalytics(tenantId: string) {
    const { data } = await backendApi.get<{ studentCount: number; staffCount: number; classCount: number }>(`/platform/tenants/${tenantId}/analytics`);
    return data;
}

export async function fetchTenantAnalyticsComparison(): Promise<TenantAnalyticsComparisonRow[]> {
    const { data } = await backendApi.get<unknown>('/platform/tenants/analytics-comparison');
    return normalizeTenantAnalyticsComparison(data);
}

export async function fetchTenantCountsByLevel(): Promise<Record<string, number>> {
    const { data } = await backendApi.get<Record<string, number>>('/platform/tenants/counts-by-level');
    return data ?? {};
}

// Subscription & Billing
export async function fetchSubscriptionPlans(): Promise<SubscriptionPlan[]> {
    const { data } = await backendApi.get<unknown>('/platform/subscription-plans');
    return normalizeSubscriptionPlans(data);
}

// UpsertSubscriptionPlanDto — NOT the SubscriptionPlan read row. It whitelists
// { id?, name, tier, monthly_price, yearly_price } only, and both prices are
// @IsExactMoney decimal STRINGS: a JSON number is rejected with 400
// (INV-MONEY-002). The canonical input type lives with the other writer of this
// route so the two cannot drift apart.
export async function upsertSubscriptionPlan(plan: UpsertSubscriptionPlanInput) {
    await backendApi.post('/platform/subscription-plans', plan);
}

// Returns a currency-qualified total, not a bare number: the endpoint used to
// sum payments.amount across tenants billing in different currencies.
export async function fetchPlatformRevenue(startDate: string, endDate: string): Promise<PlatformRevenueTotal> {
    const { data } = await backendApi.get<unknown>('/platform/revenue', {
        params: { startDate, endDate }
    });
    return normalizePlatformRevenue(data);
}

// Support Tickets
export async function fetchSupportTickets(params: {
    status?: string;
    search?: string;
    after?: string;
    limit?: number;
} = {}): Promise<SupportTicketPage> {
    const { data } = await backendApi.get<SupportTicketPage>('/platform/support-tickets', {
        params
    });
    return data;
}

export async function updateSupportTicket(
    id: string,
    ticket: Partial<Pick<SupportTicket, 'status' | 'priority'>>,
): Promise<{ success: boolean; error?: string }> {
    const { data } = await backendApi.patch<{ success: boolean; error?: string }>(`/platform/support-tickets/${id}`, ticket);
    if (data?.success === false) {
      throw new Error(data.error || 'Support ticket update failed');
    }
    return data;
}

// Audit Logs
export async function fetchPlatformAuditLogs(limit = 100): Promise<AuditLogEntry[]> {
    const { data } = await backendApi.get<AuditLogEntry[]>('/platform/audit-logs', {
        params: { limit }
    });
    return data;
}

/**
 * Ceiling on security-event rows materialised into the browser (INV-TRUTH-006).
 *
 * `/platform/audit-logs/security` takes only `PlatformPaginationQueryDto`
 * (limit + after) — there is no date predicate that could bound the walk, and
 * the trail is platform-wide and tenant-independent. `pageSize` below is a PAGE
 * size, not a row budget (callers such as `useSecurityAuditLogs(limit)` pass
 * their "limit" straight into it), so without this ceiling one page mount walks
 * the entire security history into one array.
 */
export const SECURITY_AUDIT_MAX_ROWS = 5000;

export async function fetchSecurityAuditLogs(pageSize = 100): Promise<SecurityAuditEvent[]> {
    return fetchBoundedRows<SecurityAuditEvent>(
        'The platform security audit trail',
        SECURITY_AUDIT_MAX_ROWS,
        (after) =>
            backendApi.get<SecurityAuditEvent[]>('/platform/audit-logs/security', {
                params: { limit: pageSize, ...(after ? { after } : {}) }
            })
    );
}

// Scheduled Jobs
export async function fetchScheduledJobs(): Promise<ScheduledJob[]> {
    const { data } = await backendApi.get<ScheduledJob[]>('/platform/scheduled-jobs');
    return data;
}

export async function updateScheduledJob(id: string, job: Partial<ScheduledJob>) {
    await backendApi.patch(`/platform/scheduled-jobs/${id}`, job);
}

// System Health
export interface PlatformSystemHealth {
    database: string;
    storage: string;
    functions: string;
    lastChecked: string;
}

export async function fetchSystemHealth(): Promise<PlatformSystemHealth> {
    const { data } = await backendApi.get<PlatformSystemHealth>('/platform/system/health');
    return data;
}

export async function fetchLiveActivityFeed(limit = 50) {
    const { data } = await backendApi.get<AuditLogEntry[]>('/platform/system/activity', {
        params: { limit }
    });
    return data;
}

// Transfer Requests
/**
 * Ceiling on transfer-request rows materialised per status (INV-TRUTH-006).
 * `reviewed` is an append-only history with no date predicate on the endpoint,
 * so the exhaustive walk needs a bound it cannot exceed.
 */
export const TRANSFER_REQUEST_MAX_ROWS = 5000;

export async function fetchTransferRequests(): Promise<TransferRequest[]> {
    const fetchStatus = (status: 'pending' | 'reviewed') =>
        fetchBoundedRows<TransferRequest>(
            `The ${status} transfer-request list`,
            TRANSFER_REQUEST_MAX_ROWS,
            (after) =>
                backendApi.get<TransferRequest[]>('/platform/transfer-requests', {
                    params: { limit: 100, status, ...(after ? { after } : {}) }
                })
        );
    const [pending, reviewed] = await Promise.all([
        fetchStatus('pending'),
        fetchStatus('reviewed')
    ]);
    return [...pending, ...reviewed];
}

export async function reviewTransferRequest(
    requestId: string,
    payload: ReviewTransferRequestPayload
): Promise<ReviewTransferRequestResponse> {
    // The review route is tenant-predicated: the body must name the tenant that
    // owns the request, so the lookup on { id, tenant_id } answers 404 rather
    // than acting on another tenant's request.
    const { data } = await backendApi.post<ReviewTransferRequestResponse>(
        `/platform/transfer-requests/${requestId}/review`,
        {
            tenant_id: payload.tenant_id,
            action: payload.action,
            ...(payload.reason !== undefined ? { reason: payload.reason } : {}),
        }
    );
    return data;
}

// Tenant Subscriptions
export async function fetchTenantSubscription(tenantId: string): Promise<TenantSubscription | null> {
    const { data } = await backendApi.get<TenantSubscription | null>(`/platform/tenants/${tenantId}/subscription`);
    return data;
}

// The legacy POST /platform/tenants/:id/subscription upsert is retired (410).
// Terms activate only from an approved offer with conclusive evidence, and a
// trial only from an approved trial offer: use the tenant lifecycle screen
// (/platform-admin/tenants/:id/lifecycle) and its activation/trial dialogs.

// Plans
export async function fetchAllPlans(): Promise<PlanTemplate[]> {
  const { data } = await backendApi.get<unknown>('/platform/plans');
  return normalizePlanTemplates(data);
}

// Platform Layout
export async function checkPlatformAdminRole(userId: string): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ isPlatformAdmin: boolean }>(`/platform/check-admin/${userId}`);
    return data.isPlatformAdmin;
  } catch {
    return false;
  }
}

// Networks (tenant groupings for multi-school districts / federations)
export interface PlatformNetwork {
  id: string;
  name: string;
  description?: string | null;
  tenant_ids?: string[];
  created_at?: string;
  updated_at?: string;
}

/**
 * Network grouping (multi-school district / federation) has no backend resource
 * yet — there is no `/platform/networks` controller. Calling the missing route
 * 404s, which crashed NetworkManagement with an error card and made the create
 * wizard always fail with a raw 404 (R8-05). Until the backend ships the
 * resource, list reads degrade to an empty set (the page already renders an
 * honest "No networks yet" empty state) and creates throw an explicit,
 * user-readable "not yet available" error instead of a misleading 404.
 */
export const NETWORKS_NOT_AVAILABLE_MESSAGE =
  'Network management is not available yet.';

export async function fetchNetworks(): Promise<PlatformNetwork[]> {
  // No backend route exists; return empty so the list shows its empty state
  // rather than a 404 error card.
  return [];
}

export async function createNetwork(_input: Partial<PlatformNetwork>): Promise<PlatformNetwork> {
  // No backend route exists; fail loudly and honestly rather than POSTing into
  // a 404. The wizard catches this and shows its error toast.
  throw new Error(NETWORKS_NOT_AVAILABLE_MESSAGE);
}
