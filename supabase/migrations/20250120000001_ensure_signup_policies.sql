-- Ensure profiles and user_roles RLS policies work correctly during signup
-- This migration ensures users can query their own data (even if it doesn't exist yet)
-- and that SECURITY DEFINER functions can create records.

BEGIN;

-- =====================================================
-- STEP 1: Fix profiles policies
-- =====================================================

-- Drop existing policies to recreate them in correct order
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view profiles in their tenant" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can manage profiles in their tenant" ON public.profiles;
DROP POLICY IF EXISTS "System can create profiles" ON public.profiles;

-- Priority 1: Users can always view their own profile (even if it doesn't exist yet)
-- This prevents 500 errors during signup when checking if profile exists
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

-- Priority 2: Users can view profiles in their tenant (after profile exists)
-- This uses get_user_tenant which is safe because it queries profiles, not org_users
CREATE POLICY "Users can view profiles in their tenant"
  ON public.profiles FOR SELECT
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    OR id = auth.uid() -- Redundant but ensures own profile is always visible
  );

-- Users can update their own profile
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- System functions can create profiles (SECURITY DEFINER functions)
CREATE POLICY "System can create profiles"
  ON public.profiles FOR INSERT
  WITH CHECK (true);

-- Admins can manage profiles in their tenant (for staff management)
CREATE POLICY "Users can manage profiles in their tenant"
  ON public.profiles FOR ALL
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    AND public.has_role(auth.uid(), 'admin'::app_role)
  );

-- =====================================================
-- STEP 2: Fix user_roles policies
-- =====================================================

-- Drop existing policies
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view roles in their tenant" ON public.user_roles;
DROP POLICY IF EXISTS "Users can manage user roles in their tenant" ON public.user_roles;
DROP POLICY IF EXISTS "System can create user roles" ON public.user_roles;

-- Priority 1: Users can always view their own roles (even if they don't have any yet)
-- This prevents 500 errors during signup when checking roles
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (user_id = auth.uid());

-- Priority 2: Users can view roles in their tenant
CREATE POLICY "Users can view roles in their tenant"
  ON public.user_roles FOR SELECT
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    OR user_id = auth.uid() -- Redundant but ensures own roles are always visible
  );

-- System functions can create user_roles (SECURITY DEFINER functions)
CREATE POLICY "System can create user roles"
  ON public.user_roles FOR INSERT
  WITH CHECK (true);

-- Admins can manage roles in their tenant
CREATE POLICY "Users can manage user roles in their tenant"
  ON public.user_roles FOR ALL
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    AND public.has_role(auth.uid(), 'admin'::app_role)
  );

-- =====================================================
-- STEP 3: Ensure get_user_tenant function is safe
-- =====================================================

-- This function is used by profiles and user_roles policies
-- It's safe because it queries profiles (not org_users), so no recursion
CREATE OR REPLACE FUNCTION public.get_user_tenant(_user_id UUID)
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = _user_id
$$;

-- =====================================================
-- STEP 4: Verify policies
-- =====================================================

DO $$
DECLARE
  profiles_policy_count INTEGER;
  user_roles_policy_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO profiles_policy_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'profiles';
  
  SELECT COUNT(*) INTO user_roles_policy_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'user_roles';
  
  RAISE NOTICE '✓ Profiles policies: %', profiles_policy_count;
  RAISE NOTICE '✓ User roles policies: %', user_roles_policy_count;
  
  IF profiles_policy_count < 3 THEN
    RAISE WARNING 'Expected at least 3 policies on profiles';
  END IF;
  
  IF user_roles_policy_count < 3 THEN
    RAISE WARNING 'Expected at least 3 policies on user_roles';
  END IF;
END $$;

COMMIT;

