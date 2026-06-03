-- Migration: Add RLS policies for plan_instances table
-- Purpose: Fix 400 error when querying plan_instances on Settings page
-- The plan_instances table needs proper RLS policies for tenant admins

-- ============================================================================
-- 1. ENABLE RLS ON PLAN_INSTANCES
-- ============================================================================

ALTER TABLE public.plan_instances ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 2. ADD SELECT POLICY FOR PLAN_INSTANCES
-- Users can view their own tenant's plan instances
-- ============================================================================

DROP POLICY IF EXISTS plan_instances_select ON public.plan_instances;
CREATE POLICY plan_instances_select ON public.plan_instances FOR SELECT USING (
  tenant_id = public.get_user_tenant_id() 
  OR public.is_platform_admin()
);

-- ============================================================================
-- 3. ADD MODIFY POLICY FOR PLAN_INSTANCES (Platform Admin Only)
-- ============================================================================

DROP POLICY IF EXISTS plan_instances_modify ON public.plan_instances;
CREATE POLICY plan_instances_modify ON public.plan_instances FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 4. ENSURE PLAN_TEMPLATES HAS SELECT POLICY
-- Plan templates should be readable by all authenticated users
-- ============================================================================

ALTER TABLE public.plan_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS plan_templates_select ON public.plan_templates;
CREATE POLICY plan_templates_select ON public.plan_templates FOR SELECT USING (true);

DROP POLICY IF EXISTS plan_templates_modify ON public.plan_templates;
CREATE POLICY plan_templates_modify ON public.plan_templates FOR ALL 
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

-- ============================================================================
-- 5. GRANT SERVICE ROLE ACCESS
-- ============================================================================

GRANT ALL ON public.plan_instances TO service_role;
GRANT ALL ON public.plan_templates TO service_role;

-- Add comment
COMMENT ON POLICY plan_instances_select ON public.plan_instances IS 
    'Users can view their own tenant plan instances, platform admins can view all';
