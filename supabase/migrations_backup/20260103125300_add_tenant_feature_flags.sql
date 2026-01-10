-- Add tenant_feature_flags table
-- Purpose: Fix schema mismatch - API code references this table
-- Date: 2026-01-03

CREATE TABLE IF NOT EXISTS public.tenant_feature_flags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    feature_key TEXT NOT NULL,
    is_enabled BOOLEAN NOT NULL DEFAULT false,
    configuration JSONB DEFAULT '{}',
    enabled_at TIMESTAMPTZ,
    disabled_at TIMESTAMPTZ,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, feature_key)
);

-- Enable RLS
ALTER TABLE public.tenant_feature_flags ENABLE ROW LEVEL SECURITY;

-- RLS Policy
CREATE POLICY "tenant_isolation_tenant_feature_flags" ON public.tenant_feature_flags
FOR ALL USING (tenant_id = (SELECT (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid));

-- Indexes
CREATE INDEX IF NOT EXISTS idx_tenant_feature_flags_tenant ON public.tenant_feature_flags(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_feature_flags_key ON public.tenant_feature_flags(tenant_id, feature_key);
