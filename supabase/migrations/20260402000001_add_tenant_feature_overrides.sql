-- Migration: SG-10 Feature flags system — add tenant-level overrides
-- The global feature_flags table already exists (migration 20260207000007).
-- This migration adds per-tenant overrides and seeds new default flags.

-- ============================================================================
-- 1. ADD default_enabled COLUMN (rename is_enabled for clarity)
-- ============================================================================

-- Add default_enabled column if not present (backwards-compatible)
ALTER TABLE public.feature_flags
  ADD COLUMN IF NOT EXISTS default_enabled BOOLEAN NOT NULL DEFAULT false;

-- Sync existing is_enabled values into default_enabled
UPDATE public.feature_flags SET default_enabled = is_enabled WHERE default_enabled IS DISTINCT FROM is_enabled;

-- ============================================================================
-- 2. CREATE TENANT FEATURE OVERRIDES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_feature_overrides (
    id UUID NOT NULL DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    feature_key VARCHAR(100) NOT NULL REFERENCES public.feature_flags(key) ON DELETE CASCADE,
    enabled BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT tenant_feature_overrides_pkey PRIMARY KEY (id),
    CONSTRAINT tenant_feature_overrides_unique UNIQUE (tenant_id, feature_key)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_tenant_feature_overrides_tenant
  ON public.tenant_feature_overrides (tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_feature_overrides_key
  ON public.tenant_feature_overrides (feature_key);

-- Enable RLS
ALTER TABLE public.tenant_feature_overrides ENABLE ROW LEVEL SECURITY;

-- Tenant members can read their own overrides
CREATE POLICY tenant_feature_overrides_select
  ON public.tenant_feature_overrides FOR SELECT
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- Only platform admins can modify overrides
CREATE POLICY tenant_feature_overrides_insert
  ON public.tenant_feature_overrides FOR INSERT
  WITH CHECK (public.is_platform_admin());

CREATE POLICY tenant_feature_overrides_update
  ON public.tenant_feature_overrides FOR UPDATE
  USING (public.is_platform_admin());

CREATE POLICY tenant_feature_overrides_delete
  ON public.tenant_feature_overrides FOR DELETE
  USING (public.is_platform_admin());

-- ============================================================================
-- 3. SEED NEW DEFAULT FEATURE FLAGS (SG-10)
-- ============================================================================

INSERT INTO public.feature_flags (key, name, description, is_enabled, default_enabled) VALUES
    ('realtime-messaging', 'Realtime Messaging', 'Enable real-time messaging between users', true, true),
    ('advanced-analytics', 'Advanced Analytics', 'Enable advanced analytics dashboards and insights', false, false),
    ('bulk-sms', 'Bulk SMS', 'Enable bulk SMS notifications to parents and staff', false, false),
    ('mobile-money-payments', 'Mobile Money Payments', 'Enable M-Pesa, Airtel Money, and MTN Mobile Money payment processing', true, true),
    ('parent-portal', 'Parent Portal', 'Enable parent access portal for grades, attendance, and messaging', true, true)
ON CONFLICT (key) DO NOTHING;

-- Add updated_at trigger for tenant_feature_overrides
CREATE OR REPLACE FUNCTION public.update_tenant_feature_overrides_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_tenant_feature_overrides_updated_at ON public.tenant_feature_overrides;
CREATE TRIGGER set_tenant_feature_overrides_updated_at
    BEFORE UPDATE ON public.tenant_feature_overrides
    FOR EACH ROW
    EXECUTE FUNCTION public.update_tenant_feature_overrides_updated_at();

COMMENT ON TABLE public.tenant_feature_overrides IS 'Per-tenant feature flag overrides; falls back to feature_flags.default_enabled when no override exists';
