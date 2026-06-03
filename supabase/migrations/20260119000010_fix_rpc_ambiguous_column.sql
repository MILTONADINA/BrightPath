-- Migration: Fix ambiguous column reference in signup RPC functions
-- Issue: ON CONFLICT (user_id, tenant_id, school_id, role) causes ambiguity 
--        because 'tenant_id' matches both a variable and column name
-- Solution: Use DO NOTHING instead of DO UPDATE to avoid the ambiguity issue

-- ============================================================================
-- DROP OLD FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.assign_admin_role_for_signup(UUID, UUID);

-- ============================================================================
-- INITIALIZE TENANT FOR STANDALONE SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_user_id UUID,
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from school name
  v_slug := lower(regexp_replace(p_school_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_school_name, 'school', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (this IS the school in this system)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_school_name, COALESCE(p_school_type, 'secondary'), true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  -- 4. Assign admin role to the user
  -- For fresh signup, there should be no conflict - just insert
  -- A unique constraint on (user_id, tenant_id, school_id, role) exists
  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'admin');
  EXCEPTION WHEN unique_violation THEN
    -- Role already exists, ignore
    NULL;
  END;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ============================================================================
-- INITIALIZE TENANT FOR GROUP SIGNUP
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_user_id UUID,
  p_org_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, organization_id UUID, message TEXT)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tenant_id UUID;
  v_org_id UUID;
  v_slug TEXT;
BEGIN
  -- Validate user_id
  IF p_user_id IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, NULL::UUID, 'User ID is required'::TEXT;
    RETURN;
  END IF;

  -- Generate a unique slug from org name
  v_slug := lower(regexp_replace(p_org_name, '[^a-zA-Z0-9]', '-', 'g'));
  v_slug := v_slug || '-' || substr(gen_random_uuid()::text, 1, 8);

  -- 1. Create the tenant (group/network level) with all required fields
  INSERT INTO public.tenants (name, type, slug, country_code, currency, status, timezone)
  VALUES (p_org_name, 'group', v_slug, p_country_code, p_currency, 'active', 'Africa/Nairobi')
  RETURNING id INTO v_tenant_id;

  -- 2. Create the organization (group/network entity)
  INSERT INTO public.organizations (tenant_id, name, type, is_active)
  VALUES (v_tenant_id, p_org_name, 'group', true)
  RETURNING id INTO v_org_id;

  -- 3. Create or update the user's profile
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
    email = COALESCE(EXCLUDED.email, public.profiles.email);

  -- 4. Assign owner role to the user
  -- For fresh signup, there should be no conflict - just insert
  -- A unique constraint on (user_id, tenant_id, school_id, role) exists
  BEGIN
    INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
    VALUES (p_user_id, v_tenant_id, NULL, 'owner');
  EXCEPTION WHEN unique_violation THEN
    -- Role already exists, ignore
    NULL;
  END;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;
