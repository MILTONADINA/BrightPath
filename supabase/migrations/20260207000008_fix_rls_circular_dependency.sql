-- Migration: Fix RLS circular dependency in helper functions
-- Purpose: The is_platform_admin() and is_org_admin() functions query user_roles
--          but user_roles has RLS that calls these functions - circular dependency.
--          Fix by ensuring the helper functions run as SECURITY DEFINER and 
--          bypass RLS when checking roles.

-- ============================================================================
-- 1. RECREATE HELPER FUNCTIONS WITH PROPER SECURITY
-- ============================================================================

-- Drop and recreate is_platform_admin to bypass RLS when checking roles
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN AS $$
DECLARE
  result BOOLEAN;
BEGIN
  -- Use SECURITY DEFINER to bypass RLS on user_roles table
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
    AND ur.role IN ('platform_admin', 'super_admin')
  ) INTO result;
  RETURN COALESCE(result, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- Drop and recreate is_org_admin to bypass RLS when checking roles
CREATE OR REPLACE FUNCTION public.is_org_admin()
RETURNS BOOLEAN AS $$
DECLARE
  result BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = auth.uid()
    AND ur.role IN ('admin', 'owner', 'principal', 'org_admin', 'school_admin')
  ) INTO result;
  RETURN COALESCE(result, false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';

-- ============================================================================
-- 2. GRANT EXECUTE PERMISSIONS ON HELPER FUNCTIONS
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_org_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_tenant_id() TO authenticated;

-- ============================================================================
-- 3. SIMPLIFY USER_ROLES SELECT POLICY
-- ============================================================================

-- Drop existing policy and recreate with simpler logic
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;

-- Users can always read their own roles
-- Platform admins can read all roles (checked via SECURITY DEFINER function)
-- Tenant members can read roles within their tenant
CREATE POLICY user_roles_select ON public.user_roles FOR SELECT USING (
  user_id = auth.uid()  -- Always allow reading own roles
  OR public.is_platform_admin()  -- Platform admins see all
  OR (tenant_id IS NOT NULL AND tenant_id = public.get_user_tenant_id())  -- Same tenant
);

-- Add comment for documentation
COMMENT ON FUNCTION public.is_platform_admin() IS 
  'Checks if current user has platform_admin or super_admin role. Uses SECURITY DEFINER to bypass RLS.';
COMMENT ON FUNCTION public.is_org_admin() IS 
  'Checks if current user has org admin role. Uses SECURITY DEFINER to bypass RLS.';
