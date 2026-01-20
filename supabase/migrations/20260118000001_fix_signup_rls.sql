-- Migration: Fix RLS Policies for Signup Flow
-- Purpose: Allow new users to create their own profile and access their roles during signup
-- Issue: ISS-004 - New users get 403 on profiles/user_roles tables

-- ============================================================================
-- PROFILES - Add INSERT policy for users to create their own profile
-- ============================================================================

-- Allow authenticated users to insert their own profile (id must match auth.uid())
DROP POLICY IF EXISTS profiles_insert ON public.profiles;
CREATE POLICY profiles_insert ON public.profiles FOR INSERT 
WITH CHECK (
  id = (SELECT auth.uid())
);

-- Add policy for users to read their own profile even before tenant assignment
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles FOR SELECT USING (
  id = (SELECT auth.uid()) 
  OR public.is_platform_admin()
  OR tenant_id = public.get_user_tenant_id()
);

-- ============================================================================
-- USER_ROLES - Allow users to read their own roles
-- ============================================================================

-- Recreate select policy to include self-access without tenant_id requirement
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;
CREATE POLICY user_roles_select ON public.user_roles FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR tenant_id = public.get_user_tenant_id()
  OR public.is_platform_admin()
);

-- ============================================================================
-- ONBOARDING_STATE - Allow users to manage their own onboarding state
-- ============================================================================

-- Enable RLS if not already enabled
ALTER TABLE IF EXISTS public.onboarding_state ENABLE ROW LEVEL SECURITY;

-- Allow users to select their own onboarding state
DROP POLICY IF EXISTS onboarding_state_select ON public.onboarding_state;
CREATE POLICY onboarding_state_select ON public.onboarding_state FOR SELECT USING (
  user_id = (SELECT auth.uid())
  OR public.is_platform_admin()
);

-- Allow users to insert their own onboarding state
DROP POLICY IF EXISTS onboarding_state_insert ON public.onboarding_state;
CREATE POLICY onboarding_state_insert ON public.onboarding_state FOR INSERT 
WITH CHECK (
  user_id = (SELECT auth.uid())
);

-- Allow users to update their own onboarding state
DROP POLICY IF EXISTS onboarding_state_update ON public.onboarding_state;
CREATE POLICY onboarding_state_update ON public.onboarding_state FOR UPDATE USING (
  user_id = (SELECT auth.uid())
) WITH CHECK (
  user_id = (SELECT auth.uid())
);

-- ============================================================================
-- TENANTS - Allow initial tenant creation during signup (via SECURITY DEFINER RPC)
-- ============================================================================

-- Create a SECURITY DEFINER function for tenant creation during signup
-- This bypasses RLS to allow creating the initial tenant
CREATE OR REPLACE FUNCTION public.create_tenant_for_signup(
  p_tenant_name TEXT,
  p_country_code TEXT DEFAULT 'KE',
  p_currency TEXT DEFAULT 'KES'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
BEGIN
  -- Ensure the caller is authenticated
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Create the tenant
  INSERT INTO public.tenants (name, country_code, currency, status)
  VALUES (p_tenant_name, p_country_code, p_currency, 'active')
  RETURNING id INTO v_tenant_id;

  RETURN v_tenant_id;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.create_tenant_for_signup(TEXT, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- PROFILES - SECURITY DEFINER function to create profile during signup
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_profile_for_signup(
  p_user_id UUID,
  p_tenant_id UUID,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Ensure the caller is the user being created
  IF (SELECT auth.uid()) IS NULL OR (SELECT auth.uid()) != p_user_id THEN
    RAISE EXCEPTION 'Cannot create profile for another user';
  END IF;

  -- Create the profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email, status, onboarding_complete)
  VALUES (p_user_id, p_tenant_id, p_full_name, p_email, 'active', false)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = COALESCE(EXCLUDED.tenant_id, public.profiles.tenant_id),
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name);
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.create_profile_for_signup(UUID, UUID, TEXT, TEXT) TO authenticated;

-- ============================================================================
-- USER_ROLES - SECURITY DEFINER function to assign initial role during signup
-- ============================================================================

CREATE OR REPLACE FUNCTION public.assign_admin_role_for_signup(
  p_user_id UUID,
  p_tenant_id UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Ensure the caller is the user being assigned the role
  IF (SELECT auth.uid()) IS NULL OR (SELECT auth.uid()) != p_user_id THEN
    RAISE EXCEPTION 'Cannot assign role to another user';
  END IF;

  -- Assign the admin role for the tenant
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, p_tenant_id, 'admin')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.assign_admin_role_for_signup(UUID, UUID) TO authenticated;
