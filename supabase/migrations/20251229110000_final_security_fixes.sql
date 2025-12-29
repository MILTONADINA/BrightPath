-- =====================================================
-- Migration: Final Security Fixes
-- =====================================================
-- Directly addresses remaining security advisor issues:
-- 1. user_engagement_metrics - force remove SECURITY DEFINER
-- 2. get_user_entitlements_v2 - ensure search_path is set
-- 
-- Date: 2025-12-29
-- =====================================================

-- =====================================================
-- FIX 1: user_engagement_metrics view
-- =====================================================
-- Drop completely and recreate as a simple view (SECURITY INVOKER is default)

DROP VIEW IF EXISTS public.user_engagement_metrics CASCADE;

-- Recreate as simple view WITHOUT any security options
CREATE VIEW public.user_engagement_metrics AS
SELECT 
    p.id as user_id,
    p.tenant_id,
    p.full_name,
    p.email,
    p.created_at as account_created,
    (SELECT COUNT(*) FROM public.audit_logs al WHERE al.user_id = p.id) as total_actions,
    (SELECT MAX(al.created_at) FROM public.audit_logs al WHERE al.user_id = p.id) as last_activity
FROM public.profiles p;

-- Explicitly set to SECURITY INVOKER (PostgreSQL 15+)
-- This ensures it uses the caller's permissions, not the creator's
ALTER VIEW public.user_engagement_metrics SET (security_invoker = on);

-- =====================================================
-- FIX 2: get_user_entitlements_v2 function
-- =====================================================
-- Drop and recreate with explicit search_path

DROP FUNCTION IF EXISTS public.get_user_entitlements_v2(UUID);

CREATE FUNCTION public.get_user_entitlements_v2(p_user_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO public
AS $$
DECLARE
    v_user_id UUID;
    v_tenant_id UUID;
    v_plan_name TEXT;
    v_entitlements JSONB;
BEGIN
    v_user_id := COALESCE(p_user_id, auth.uid());
    
    SELECT tenant_id INTO v_tenant_id
    FROM public.profiles WHERE id = v_user_id;
    
    SELECT pc.name INTO v_plan_name
    FROM public.tenant_subscription ts
    JOIN public.plan_catalog pc ON ts.plan_id = pc.id
    WHERE ts.tenant_id = v_tenant_id AND ts.status = 'active';
    
    v_entitlements := COALESCE(
        (SELECT features FROM public.plan_catalog WHERE name = v_plan_name),
        '{}'::jsonb
    );
    
    RETURN jsonb_build_object(
        'plan', COALESCE(v_plan_name, 'free'),
        'entitlements', v_entitlements
    );
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.get_user_entitlements_v2(UUID) TO authenticated;

-- =====================================================
-- VERIFICATION
-- =====================================================
DO $$
BEGIN
    RAISE NOTICE 'Final security fixes applied:';
    RAISE NOTICE '- user_engagement_metrics: Recreated with security_invoker = on';
    RAISE NOTICE '- get_user_entitlements_v2: Recreated with search_path TO public';
END $$;
