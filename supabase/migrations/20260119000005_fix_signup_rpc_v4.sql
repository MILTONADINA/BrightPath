-- Migration: Fix initialize_tenant_for_signup RPC functions (v4)
-- Issue: Ambiguous column reference in ON CONFLICT DO UPDATE
-- Solution: Use EXCLUDED.column for inserted values, profiles.column for existing

-- ============================================================================
-- DROP OLD FUNCTIONS
-- ============================================================================

DROP FUNCTION IF EXISTS public.initialize_tenant_for_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT);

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

  -- 3. Create or update the user's profile using EXCLUDED for upsert
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email);

  -- 4. Assign admin role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'admin')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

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

  -- 3. Create or update the user's profile using EXCLUDED for upsert
  INSERT INTO public.profiles (id, tenant_id, full_name, email)
  VALUES (p_user_id, v_tenant_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email);

  -- 4. Assign owner role to the user
  INSERT INTO public.user_roles (user_id, tenant_id, role)
  VALUES (p_user_id, v_tenant_id, 'owner')
  ON CONFLICT (user_id, tenant_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT v_tenant_id, v_org_id, 'Success'::TEXT;
END;
$$;

-- Grant execute to authenticated and service role users
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_group_signup(UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;
