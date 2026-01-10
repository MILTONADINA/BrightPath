-- Schema Governance Migration
-- Purpose: Add missing tables referenced in API code
-- Date: 2026-01-03
-- 
-- These tables were referenced in src/lib/api/*.ts but did not exist in schema.
-- Created as part of schema governance initiative.

-- API Keys table (for third-party integrations)
CREATE TABLE IF NOT EXISTS public.api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    key_hash TEXT NOT NULL, -- hashed API key, never store plaintext
    key_prefix TEXT NOT NULL, -- first 8 chars for display (e.g., "sk_live_...")
    scopes TEXT[] DEFAULT '{}', -- e.g., ['read:students', 'write:attendance']
    rate_limit_per_hour INTEGER DEFAULT 1000,
    last_used_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Assignment Files (attachments for assignments)
-- Note: assignments table created in comprehensive migration; FK added there
CREATE TABLE IF NOT EXISTS public.assignment_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    assignment_id UUID NOT NULL, -- FK added after assignments table created
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER,
    mime_type TEXT,
    uploaded_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Assignment Reminder Rules (automated reminders before due dates)
-- Note: assignments table created in comprehensive migration; FK added there
CREATE TABLE IF NOT EXISTS public.assignment_reminder_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    assignment_id UUID, -- FK added after assignments table created
    days_before_due INTEGER NOT NULL, -- e.g., 3 means remind 3 days before
    notify_via TEXT[] DEFAULT ARRAY['app'], -- 'app', 'email', 'sms', 'push'
    notify_students BOOLEAN DEFAULT true,
    notify_parents BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Communication Permissions (granular messaging permissions)
CREATE TABLE IF NOT EXISTS public.communication_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    can_send_announcements BOOLEAN DEFAULT false,
    can_send_to_parents BOOLEAN DEFAULT false,
    can_send_to_students BOOLEAN DEFAULT false,
    can_send_to_staff BOOLEAN DEFAULT false,
    can_use_email BOOLEAN DEFAULT true,
    can_use_sms BOOLEAN DEFAULT false,
    can_use_whatsapp BOOLEAN DEFAULT false,
    daily_send_limit INTEGER DEFAULT 100,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, user_id)
);

-- Tenant Feature Overrides (per-tenant feature flag customization)
CREATE TABLE IF NOT EXISTS public.tenant_feature_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    is_enabled BOOLEAN NOT NULL,
    override_reason TEXT, -- why this differs from default
    overridden_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, feature_key)
);

-- Enable RLS on all new tables
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_reminder_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_feature_overrides ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Tenant isolation
CREATE POLICY "Tenant isolation" ON public.api_keys FOR ALL 
    USING (tenant_id = (SELECT (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid));

CREATE POLICY "Tenant isolation" ON public.assignment_files FOR ALL 
    USING (tenant_id = (SELECT (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid));

CREATE POLICY "Tenant isolation" ON public.assignment_reminder_rules FOR ALL 
    USING (tenant_id = (SELECT (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid));

CREATE POLICY "Tenant isolation" ON public.communication_permissions FOR ALL 
    USING (tenant_id = (SELECT (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid));

CREATE POLICY "Tenant isolation" ON public.tenant_feature_overrides FOR ALL 
    USING (tenant_id = (SELECT (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid));

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_api_keys_tenant ON public.api_keys(tenant_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_prefix ON public.api_keys(key_prefix);
CREATE INDEX IF NOT EXISTS idx_assignment_files_assignment ON public.assignment_files(assignment_id);
CREATE INDEX IF NOT EXISTS idx_assignment_reminder_rules_assignment ON public.assignment_reminder_rules(assignment_id);
CREATE INDEX IF NOT EXISTS idx_communication_permissions_user ON public.communication_permissions(user_id);
CREATE INDEX IF NOT EXISTS idx_tenant_feature_overrides_feature ON public.tenant_feature_overrides(tenant_id, feature_key);
