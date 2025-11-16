-- Fix RLS policies to allow new users to query their own data during signup
-- This migration ensures that users can query their own profile and roles
-- even if they don't exist yet (returns null/empty, not 500 error)

-- ============================================================================
-- Fix get_user_tenant function to handle users without profiles gracefully
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_user_tenant(_user_id UUID)
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = _user_id
$$;

-- ============================================================================
-- Ensure profiles policies allow users to query their own profile
-- even if it doesn't exist (should return null, not error)
-- ============================================================================

-- The "Users can view their own profile" policy already exists and should work
-- But we need to ensure it's not blocked by other policies
-- Re-create it to ensure it's the first policy checked
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (id = auth.uid());

-- ============================================================================
-- Ensure user_roles policies allow users to query their own roles
-- even if they don't have any yet (should return empty, not error)
-- ============================================================================

-- The "Users can view their own roles" policy already exists and should work
-- Re-create it to ensure it's the first policy checked
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
CREATE POLICY "Users can view their own roles"
  ON public.user_roles FOR SELECT
  USING (user_id = auth.uid());

-- ============================================================================
-- Add INSERT policy for profiles to allow RPC function to create profiles
-- ============================================================================
DROP POLICY IF EXISTS "System can create profiles" ON public.profiles;
CREATE POLICY "System can create profiles"
  ON public.profiles FOR INSERT
  WITH CHECK (true);

-- ============================================================================
-- Add INSERT policy for user_roles to allow RPC function to create roles
-- ============================================================================
DROP POLICY IF EXISTS "System can create user roles" ON public.user_roles;
CREATE POLICY "System can create user roles"
  ON public.user_roles FOR INSERT
  WITH CHECK (true);

-- ============================================================================
-- Ensure initialize_tenant_for_signup has proper error handling
-- ============================================================================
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

  -- Link user to organization with a valid org_role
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

  -- Assign both owner and admin roles WITH tenant_id populated
  -- Use idempotent inserts to avoid conflicts if roles already exist
  BEGIN
    -- Insert owner role (if not exists)
    -- Check if role already exists before inserting
    IF NOT EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = v_user_id
        AND tenant_id = v_tenant_id
        AND school_id = v_school_id
        AND role = 'owner'::app_role
        AND (department_id IS NULL OR department_id = '00000000-0000-0000-0000-000000000000'::uuid)
    ) THEN
      INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
      VALUES (v_user_id, v_tenant_id, v_school_id, 'owner'::app_role);
    END IF;

    -- Insert admin role (if not exists)
    IF NOT EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = v_user_id
        AND tenant_id = v_tenant_id
        AND school_id = v_school_id
        AND role = 'admin'::app_role
        AND (department_id IS NULL OR department_id = '00000000-0000-0000-0000-000000000000'::uuid)
    ) THEN
      INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
      VALUES (v_user_id, v_tenant_id, v_school_id, 'admin'::app_role);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to assign roles: %', SQLERRM;
  END;

  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.initialize_tenant_for_signup(text, text, text, text, text, text) TO authenticated;

