-- Migration: Create feature_flags table and fix platform admin RLS
-- Purpose: Fix the 403 errors on PlatformDashboard and create missing feature_flags table

-- ============================================================================
-- 1. CREATE FEATURE_FLAGS TABLE (platform-level feature flags)
-- ============================================================================

CREATE TABLE IF NOT EXISTS "public"."feature_flags" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" VARCHAR(100) NOT NULL UNIQUE,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_enabled" BOOLEAN NOT NULL DEFAULT false,
    "conditions" JSONB DEFAULT '{}',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" UUID,

    CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id")
);

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_feature_flags_key ON public.feature_flags (key);
CREATE INDEX IF NOT EXISTS idx_feature_flags_is_enabled ON public.feature_flags (is_enabled);

-- Enable RLS
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

-- Platform admins can read and modify feature flags
CREATE POLICY feature_flags_select ON public.feature_flags FOR SELECT 
    USING (public.is_platform_admin() OR true); -- Reading flags is allowed for all authenticated users

CREATE POLICY feature_flags_modify ON public.feature_flags FOR ALL 
    USING (public.is_platform_admin());

-- Seed initial feature flags from the code definitions
INSERT INTO public.feature_flags (key, name, description, is_enabled) VALUES
    ('per_schema_isolation', 'Per Schema Isolation', 'Enable per-tenant schema isolation', true),
    ('entitlements_v1', 'Entitlements V1', 'Enable entitlements and quota system', true),
    ('otp_signup', 'OTP Signup', 'Enable OTP-based signup flow', true),
    ('platform_console', 'Platform Console', 'Enable platform admin console', true),
    ('networks_flow', 'Networks Flow', 'Enable school networks feature', true),
    ('payments_skeleton', 'Payments Skeleton', 'Enable payments infrastructure', true),
    ('consents_enforcement', 'Consents Enforcement', 'Enforce user consent requirements', true),
    ('payments_webhooks', 'Payments Webhooks', 'Enable payment webhook processing', false),
    ('offline_packs', 'Offline Packs', 'Enable offline data packs', false),
    ('analytics_kpis', 'Analytics KPIs', 'Enable advanced analytics dashboards', false),
    ('multilingual_packs', 'Multilingual Packs', 'Enable multilingual support', false)
ON CONFLICT (key) DO NOTHING;

-- ============================================================================
-- 2. FIX RLS FOR PLATFORM ADMIN ACCESS
-- ============================================================================

-- Update tenants policy to allow platform admins full access
DROP POLICY IF EXISTS tenants_select ON public.tenants;
CREATE POLICY tenants_select ON public.tenants FOR SELECT USING (
  id = public.get_user_tenant_id() 
  OR public.is_platform_admin()
);

-- Ensure tenant_subscription table has proper RLS for platform admins
ALTER TABLE public.tenant_subscription ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_subscription_select ON public.tenant_subscription;
CREATE POLICY tenant_subscription_select ON public.tenant_subscription FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() 
  OR public.is_platform_admin()
);

DROP POLICY IF EXISTS tenant_subscription_modify ON public.tenant_subscription;
CREATE POLICY tenant_subscription_modify ON public.tenant_subscription FOR ALL USING (
  public.is_platform_admin()
);

-- ============================================================================
-- 3. RETIRED TEST-ACCOUNT ROLE SEED
-- ============================================================================

-- NEUTRALISED 2026-08-25 — SECURITY INCIDENT.
-- This section used to grant a hard-coded test identity an unscoped
-- platform_admin role during production migration replay. That identity was
-- part of the 2026-02-07 test-account incident documented in
-- 20260207000003_assign_role_to_test_user.sql. Role fixtures belong in
-- scripts/dev-seed/, never in production migrations. The exact historical
-- grant is revoked by 20260825143000_revoke_retired_test_platform_admin_grant.sql.
-- Do not restore a user_roles write here; gate [16] enforces INV-SEC-001.
SELECT 1 WHERE false;

-- ============================================================================
-- 4. FIX PLAN_CATALOG RLS FOR PLATFORM DASHBOARD QUERIES
-- ============================================================================

ALTER TABLE public.plan_catalog ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plan_catalog_select ON public.plan_catalog;
CREATE POLICY plan_catalog_select ON public.plan_catalog FOR SELECT USING (
  true -- Plan catalog is public readable
);

CREATE POLICY plan_catalog_modify ON public.plan_catalog FOR ALL USING (
  public.is_platform_admin()
);

-- Add comment for documentation
COMMENT ON TABLE public.feature_flags IS 'Platform-level feature flags for toggling functionality';
