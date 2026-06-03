-- Migration: Fix get_user_tenant_id() helper function
-- Issue: The function was querying public.users instead of public.profiles
-- Solution: Update to query public.profiles where user data is actually stored

-- ============================================================================
-- FIX get_user_tenant_id() FUNCTION
-- ============================================================================

-- Get current user's tenant ID from PROFILES table (not users)
CREATE OR REPLACE FUNCTION public.get_user_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM public.profiles WHERE id = (SELECT auth.uid());
$$ LANGUAGE SQL SECURITY DEFINER SET search_path = '';
