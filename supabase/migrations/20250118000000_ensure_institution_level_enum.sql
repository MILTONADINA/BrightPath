-- ============================================================================
-- CRITICAL: Ensure institution_level enum type exists
-- This migration fixes the "institution_level type is missing" error
-- ============================================================================
-- This is idempotent and safe to run multiple times
-- ============================================================================

-- Step 1: Create the institution_level enum type if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'institution_level'
  ) THEN
    -- Create the enum type with the values used throughout the codebase
    CREATE TYPE public.institution_level AS ENUM (
      'primary',
      'secondary',
      'tvet',
      'university'
    );

    RAISE NOTICE '✓ Created institution_level enum type';
  ELSE
    RAISE NOTICE '✓ institution_level enum type already exists';
  END IF;
END $$;

-- Step 2: Ensure the tenants table has the institution_level column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'tenants'
    AND column_name = 'institution_level'
  ) THEN
    ALTER TABLE public.tenants
    ADD COLUMN institution_level public.institution_level DEFAULT 'secondary'::institution_level;

    RAISE NOTICE '✓ Added institution_level column to tenants table';
  ELSE
    RAISE NOTICE '✓ institution_level column already exists in tenants table';
  END IF;
END $$;

-- Step 3: Grant necessary permissions on the enum type
GRANT USAGE ON TYPE public.institution_level TO authenticated;
GRANT USAGE ON TYPE public.institution_level TO anon;
GRANT USAGE ON TYPE public.institution_level TO service_role;

-- Step 4: Verify the enum exists (will raise error if it doesn't)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'institution_level'
  ) THEN
    RAISE EXCEPTION 'Failed to create institution_level enum type';
  END IF;
END $$;

-- Step 5: Update initialize_tenant_for_signup to handle enum properly
-- This ensures the function works even if called before enum is fully propagated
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
  v_institution_level institution_level;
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

  -- Validate and normalize institution_level
  v_institution_level := CASE
    WHEN LOWER(TRIM(p_school_type)) IN ('primary', 'elementary', 'elementary school') THEN 'primary'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('secondary', 'high school', 'high', 'secondary school') THEN 'secondary'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('tvet', 'technical', 'vocational', 'technical school') THEN 'tvet'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('university', 'college', 'tertiary') THEN 'university'::institution_level
    ELSE 'secondary'::institution_level -- Default fallback
  END;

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
      v_institution_level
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

