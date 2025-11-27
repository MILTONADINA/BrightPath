-- ============================================================================
-- FIX: RLS Policies for Newly Created Users
-- Run this in Supabase SQL Editor to fix permission errors after signup
-- ============================================================================

-- ============================================================================
-- Step 1: Fix profiles table RLS policies
-- ============================================================================

-- Drop ALL existing policies on profiles to avoid conflicts and recursion
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view profiles in their tenant" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can manage profiles in their tenant" ON public.profiles;
DROP POLICY IF EXISTS "System can create profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;

-- Ensure users can view their own profile (even if tenant_id is not set yet)
-- This policy does NOT query tenants to avoid recursion
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

-- Ensure users can update their own profile
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Ensure system can create profiles (for signup RPC function)
CREATE POLICY "System can create profiles"
  ON public.profiles FOR INSERT
  WITH CHECK (true);

-- ============================================================================
-- Step 2: Fix user_roles table RLS policies
-- ============================================================================

-- Drop ALL existing policies on user_roles to avoid conflicts
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Users can view roles in their tenant" ON public.user_roles;
DROP POLICY IF EXISTS "Users can manage user roles in their tenant" ON public.user_roles;
DROP POLICY IF EXISTS "System can create user roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles in tenant" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can manage roles in tenant" ON public.user_roles;
DROP POLICY IF EXISTS "Users view own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;

-- Ensure users can view their own roles (even if they don't have any yet)
-- This policy does NOT query tenants or profiles to avoid recursion
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (user_id = auth.uid());

-- Ensure system can create user roles (for signup RPC function)
CREATE POLICY "System can create user roles"
  ON public.user_roles FOR INSERT
  WITH CHECK (true);

-- ============================================================================
-- Step 3: Fix onboarding_state table RLS policies
-- ============================================================================

-- Ensure users can view their own onboarding state
DROP POLICY IF EXISTS "Users manage own onboarding state" ON public.onboarding_state;
CREATE POLICY "Users manage own onboarding state"
  ON public.onboarding_state FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Ensure users can insert their own onboarding state (for new signups)
-- This is already covered by the above policy, but let's be explicit
DROP POLICY IF EXISTS "Users can insert own onboarding state" ON public.onboarding_state;
CREATE POLICY "Users can insert own onboarding state"
  ON public.onboarding_state FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- Step 4: Fix country_presets table RLS policies
-- ============================================================================

-- Ensure all authenticated users can view country presets (needed for signup)
DROP POLICY IF EXISTS "Anyone can view country presets" ON public.country_presets;
DROP POLICY IF EXISTS "Authenticated users can view country presets" ON public.country_presets;
DROP POLICY IF EXISTS "Anon users can view country presets" ON public.country_presets;
CREATE POLICY "Authenticated users can view country presets"
  ON public.country_presets FOR SELECT
  TO authenticated
  USING (true);

-- Also allow anon users to view (needed for signup page before login)
CREATE POLICY "Anon users can view country presets"
  ON public.country_presets FOR SELECT
  TO anon
  USING (true);

-- ============================================================================
-- Step 5: Fix tenants table RLS policies
-- ============================================================================

-- Drop ALL existing policies on tenants to avoid conflicts
DROP POLICY IF EXISTS "Users can view their tenant" ON public.tenants;
DROP POLICY IF EXISTS "Users view own tenant" ON public.tenants;
DROP POLICY IF EXISTS "Admins view own tenant" ON public.tenants;
DROP POLICY IF EXISTS "Org users can manage tenants" ON public.tenants;
DROP POLICY IF EXISTS "Owners manage all tenants" ON public.tenants;
DROP POLICY IF EXISTS "Vendors manage all tenants" ON public.tenants;

-- Ensure users can view their own tenant
-- Use a simple direct query to avoid recursion with get_user_tenant()
-- This queries profiles directly, which is safe because profiles policy only checks id = auth.uid()
CREATE POLICY "Users can view their tenant"
  ON public.tenants FOR SELECT
  USING (
    id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 6: Fix schools table RLS policies
-- ============================================================================

-- Ensure users can view schools in their tenant
-- Use a simple direct query to avoid recursion
DROP POLICY IF EXISTS "Users can view schools in their tenant" ON public.schools;
CREATE POLICY "Users can view schools in their tenant"
  ON public.schools FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 7: Grant necessary permissions
-- ============================================================================

-- Ensure authenticated role has basic permissions
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT ON public.onboarding_state TO authenticated;
GRANT SELECT ON public.country_presets TO authenticated;
GRANT SELECT ON public.tenants TO authenticated;
GRANT SELECT ON public.schools TO authenticated;

-- Grant anon role access to country_presets for signup flow
GRANT SELECT ON public.country_presets TO anon;

-- ============================================================================
-- Verification queries (run these to check policies are working)
-- ============================================================================

-- Check profiles policies
-- SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
-- FROM pg_policies
-- WHERE tablename = 'profiles'
-- ORDER BY policyname;

-- Check user_roles policies
-- SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
-- FROM pg_policies
-- WHERE tablename = 'user_roles'
-- ORDER BY policyname;

-- Check onboarding_state policies
-- SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
-- FROM pg_policies
-- WHERE tablename = 'onboarding_state'
-- ORDER BY policyname;

-- Check country_presets policies
-- SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
-- FROM pg_policies
-- WHERE tablename = 'country_presets'
-- ORDER BY policyname;

