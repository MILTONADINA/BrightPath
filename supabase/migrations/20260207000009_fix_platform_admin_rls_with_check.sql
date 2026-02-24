-- Migration: Fix feature_flags RLS policy WITH CHECK clause
-- Purpose: The feature_flags_modify policy uses FOR ALL with USING but needs WITH CHECK for INSERT/UPDATE
-- Also add policies for other platform admin tables

-- ============================================================================
-- 1. FIX FEATURE_FLAGS RLS POLICY
-- ============================================================================

-- Drop existing policy that's missing WITH CHECK
DROP POLICY IF EXISTS feature_flags_modify ON public.feature_flags;

-- Recreate with both USING (for SELECT/DELETE) and WITH CHECK (for INSERT/UPDATE)
CREATE POLICY feature_flags_modify ON public.feature_flags FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 2. FIX PLAN_CATALOG RLS POLICY (missing WITH CHECK)
-- ============================================================================

DROP POLICY IF EXISTS plan_catalog_modify ON public.plan_catalog;

CREATE POLICY plan_catalog_modify ON public.plan_catalog FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 3. ADD RLS FOR PLAN_FEATURES TABLE
-- ============================================================================

-- Enable RLS on plan_features if not already
ALTER TABLE public.plan_features ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plan_features_select ON public.plan_features;
CREATE POLICY plan_features_select ON public.plan_features FOR SELECT 
    USING (true);  -- Plan features readable by all authenticated

DROP POLICY IF EXISTS plan_features_modify ON public.plan_features;
CREATE POLICY plan_features_modify ON public.plan_features FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 4. ADD RLS FOR TENANT_SUBSCRIPTION MODIFY POLICY WITH CHECK
-- ============================================================================

DROP POLICY IF EXISTS tenant_subscription_modify ON public.tenant_subscription;

CREATE POLICY tenant_subscription_modify ON public.tenant_subscription FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 5. ADD RLS FOR AUDIT_LOGS TABLE
-- ============================================================================

DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public' AND tablename = 'audit_logs') THEN
        ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
        
        DROP POLICY IF EXISTS audit_logs_select ON public.audit_logs;
        CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT 
            USING (public.is_platform_admin() OR tenant_id = public.get_user_tenant_id());
        
        DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;
        CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT 
            WITH CHECK (true);  -- Audit logs can be inserted by any authenticated user
    END IF;
END $$;

-- ============================================================================
-- 6. ENSURE TENANTS MODIFY POLICY EXISTS FOR PLATFORM ADMINS
-- ============================================================================

DROP POLICY IF EXISTS tenants_modify ON public.tenants;

CREATE POLICY tenants_modify ON public.tenants FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- Add comments
COMMENT ON POLICY feature_flags_modify ON public.feature_flags IS 
    'Platform admins can create, update, delete feature flags';
