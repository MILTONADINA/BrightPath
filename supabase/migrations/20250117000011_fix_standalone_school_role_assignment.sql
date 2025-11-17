-- Fix role assignment for standalone school signup
-- CRITICAL: Standalone schools should get admin + principal roles, NOT owner
-- Owner role is reserved for Group Owners who manage multiple institutions
--
-- This migration fixes the initialize_tenant_for_signup function to correctly
-- assign roles based on the signup type (standalone vs group)

CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name text,
  p_country_code text,
  p_currency text,
  p_school_type text,
  p_full_name text,
  p_email text
)
RETURNS TABLE(tenant_id uuid, school_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_organization_id uuid;
  v_tenant_id uuid;
  v_school_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Idempotency: if profile already exists, return linked tenant/school
  IF EXISTS (SELECT 1 FROM public.profiles pr WHERE pr.id = v_user_id) THEN
    SELECT pr.tenant_id, pr.school_id
    INTO v_tenant_id, v_school_id
    FROM public.profiles pr
    WHERE pr.id = v_user_id;

    RETURN QUERY SELECT v_tenant_id, v_school_id;
    RETURN;
  END IF;

  -- Validate inputs
  IF p_school_name IS NULL OR p_school_name = '' THEN
    RAISE EXCEPTION 'School name is required';
  END IF;

  IF p_country_code IS NULL OR p_country_code = '' THEN
    RAISE EXCEPTION 'Country code is required';
  END IF;

  IF p_currency IS NULL OR p_currency = '' THEN
    RAISE EXCEPTION 'Currency is required';
  END IF;

  IF p_school_type IS NULL OR p_school_type = '' THEN
    RAISE EXCEPTION 'School type is required';
  END IF;

  -- Create organization first
  BEGIN
    INSERT INTO public.organizations (name, currency)
    VALUES (p_school_name, p_currency)
    RETURNING organizations.id INTO v_organization_id;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to create organization: %', SQLERRM;
  END;

  -- Create tenant with organization_id
  BEGIN
    INSERT INTO public.tenants (
      name,
      organization_id,
      country_code,
      currency,
      institution_level
    )
    VALUES (
      p_school_name,
      v_organization_id,
      p_country_code,
      p_currency,
      CASE
        WHEN p_school_type::text IN ('primary', 'secondary', 'tertiary', 'mixed')
        THEN p_school_type::institution_level
        ELSE 'secondary'::institution_level
      END
    )
    RETURNING tenants.id INTO v_tenant_id;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to create tenant: %', SQLERRM;
  END;

  -- Link user to organization with org_admin role
  BEGIN
    INSERT INTO public.org_users (organization_id, user_id, role)
    VALUES (v_organization_id, v_user_id, 'org_admin'::org_role)
    ON CONFLICT (organization_id, user_id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to link user to organization: %', SQLERRM;
  END;

  -- Create school
  BEGIN
    INSERT INTO public.schools (tenant_id, name, type)
    VALUES (v_tenant_id, p_school_name, p_school_type)
    RETURNING schools.id INTO v_school_id;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to create school: %', SQLERRM;
  END;

  -- Create profile
  BEGIN
    INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email)
    VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email);
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to create profile: %', SQLERRM;
  END;

  -- CRITICAL FIX: For standalone schools, assign admin + principal roles
  -- NOT owner role. Owner role is only for group owners managing multiple schools.
  -- Check if roles exist first to avoid conflicts, then insert if missing
  BEGIN
    -- Insert admin role if it doesn't exist
    IF NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = v_user_id
        AND ur.tenant_id = v_tenant_id
        AND ur.school_id = v_school_id
        AND ur.role = 'admin'::app_role
        AND (ur.department_id IS NULL)
    ) THEN
      INSERT INTO public.user_roles (user_id, tenant_id, school_id, role, department_id)
      VALUES (v_user_id, v_tenant_id, v_school_id, 'admin'::app_role, NULL);
    END IF;

    -- Insert principal role if it doesn't exist
    IF NOT EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = v_user_id
        AND ur.tenant_id = v_tenant_id
        AND ur.school_id = v_school_id
        AND ur.role = 'principal'::app_role
        AND (ur.department_id IS NULL)
    ) THEN
      INSERT INTO public.user_roles (user_id, tenant_id, school_id, role, department_id)
      VALUES (v_user_id, v_tenant_id, v_school_id, 'principal'::app_role, NULL);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to assign roles: %', SQLERRM;
  END;

  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(text, text, text, text, text, text) TO authenticated;

-- Add comment explaining the role assignment logic
COMMENT ON FUNCTION public.initialize_tenant_for_signup IS
'Initializes tenant, school, and profile for a new user signup.
Assigns admin + principal roles for standalone schools (NOT owner role).
Owner role is reserved for group owners managing multiple institutions.';

