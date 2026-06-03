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
    name?: string;
    tenant_name?: string;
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
