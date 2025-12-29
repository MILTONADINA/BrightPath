-- =====================================================
-- Migration: Fix get_user_entitlements_v2 search_path
-- =====================================================
-- Force drop ALL overloads and recreate with correct settings
-- 
-- Date: 2025-12-29
-- =====================================================

-- Drop ALL possible overloads of this function
DROP FUNCTION IF EXISTS public.get_user_entitlements_v2();
DROP FUNCTION IF EXISTS public.get_user_entitlements_v2(UUID);
DROP FUNCTION IF EXISTS public.get_user_entitlements_v2(p_user_id UUID);

-- Recreate with explicit immutable search_path
CREATE OR REPLACE FUNCTION public.get_user_entitlements_v2(p_user_id UUID DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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

DO $$
BEGIN
    RAISE NOTICE 'Fixed get_user_entitlements_v2 with search_path = empty string (most secure)';
END $$;
