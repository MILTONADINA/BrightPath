/**
 * Platform API — Shared Types
 */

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
    country_code?: string;
    type?: string;
    institution_level?: string;
    plan?: string;
    created_at?: string;
    subscription_ends_at?: string;
    settings?: Record<string, unknown>;
    features?: Record<string, unknown>;
    subscription_tier?: string;
}

/**
 * A cross-tenant money total plus the currency it is denominated in.
 *
 * Platform figures span tenants billing in KES/UGX/TZS/RWF/ETB/NGN/GHS/ZAR, so a
 * bare number was a sum of unlike currencies. `unconvertedCurrencies` names any
 * currency the backend could not convert (no rate row) — its money is reported
 * in `byCurrency` but deliberately NOT included in `revenue`.
 */
export interface PlatformRevenueTotal {
    revenue: number;
    currency: string;
    byCurrency: { currency: string; revenue: number }[];
    mixedCurrency: boolean;
    unconvertedCurrencies: string[];
}

/** One tenant's figures on the platform Tenant Analytics Comparison table. */
export interface TenantAnalyticsComparisonRow {
    id: string;
    name: string;
    level: string;
    students: number;
    staff: number;
    /** Converted into `revenueCurrency` so tenants are actually comparable. */
    revenue: number;
    revenueCurrency?: string;
    revenueByCurrency?: { currency: string; revenue: number }[];
    revenueUnconvertedCurrencies?: string[];
    engagement: number;
}

export interface TenantCRMNote {
    id: string;
    content: string;
    author: string;
    created_at: string;
}

/**
 * A platform-admin CRM record for one tenant, persisted as an array under the
 * `tenant_crm` platform-settings key. `id` is the record's own key (matched by
 * the settings-array helpers); tenant_id/tenant_name identify the subject tenant.
 */
export interface TenantCRM {
    id: string;
    tenant_id: string;
    tenant_name: string;
    status: "lead" | "prospect" | "customer" | "enterprise" | "churned";
    tags: string[];
    notes: TenantCRMNote[];
    last_contact_at?: string;
}

export interface SupportTicket {
    id: string;
    tenant_id?: string | null;
    subject: string;
    description?: string | null;
    status: "open" | "in_progress" | "resolved" | "closed";
    priority?: "low" | "medium" | "high" | "urgent" | null;
    created_at?: string | null;
    updated_at?: string | null;
    tenants?: { name: string };
    user_id?: string | null;
    name?: string;
    tenant_name?: string | null;
}

export interface SupportTicketPage {
    data: SupportTicket[];
    meta: { total: number; limit: number; hasMore: boolean; nextCursor: string | null };
    aggregates: { total: number; open: number; inProgress: number; resolved: number };
}

export interface SubscriptionPlan {
    id: string;
    name: string;
    price: string;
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

export interface SecurityAuditEvent {
    id: string;
    tenant_id: string;
    user_id?: string | null;
    user_email?: string | null;
    event_type: string;
    severity: string;
    description: string;
    ip_address?: string | null;
    user_agent?: string | null;
    metadata?: Record<string, unknown> | null;
    resolved?: boolean | null;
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
