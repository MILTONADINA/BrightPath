-- ============================================================================
-- IMMEDIATE FIX: Run this in Supabase SQL Editor to fix institution_level error
-- ============================================================================
-- Copy and paste this entire file into Supabase Dashboard → SQL Editor → New Query
-- Then click "Run" to execute
-- ============================================================================

-- Step 1: Create the institution_level enum type if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'institution_level'
  ) THEN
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

-- Step 3: Update the RPC function to be more robust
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

  -- Create organization first
  INSERT INTO public.organizations (name, currency)
  VALUES (p_school_name, p_currency)
  RETURNING organizations.id INTO v_organization_id;

  -- Validate and normalize institution_level
  -- Map common variations to enum values, default to 'secondary'
  v_institution_level := CASE
    WHEN LOWER(TRIM(p_school_type)) IN ('primary', 'elementary', 'elementary school') THEN 'primary'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('secondary', 'high school', 'high', 'secondary school') THEN 'secondary'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('tvet', 'technical', 'vocational', 'technical school') THEN 'tvet'::institution_level
    WHEN LOWER(TRIM(p_school_type)) IN ('university', 'college', 'tertiary') THEN 'university'::institution_level
    ELSE 'secondary'::institution_level -- Default fallback
  END;

  -- Create tenant with organization_id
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

  -- Link user to organization with org_admin role
  INSERT INTO public.org_users (organization_id, user_id, role)
  VALUES (v_organization_id, v_user_id, 'org_admin'::org_role);

  -- Create school
  INSERT INTO public.schools (tenant_id, name, type)
  VALUES (v_tenant_id, p_school_name, p_school_type)
  RETURNING schools.id INTO v_school_id;

  -- Create profile
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email)
  VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email);

  -- CRITICAL FIX: Give admin + principal roles for standalone school
  -- NOT owner role (owner is for Group Owners only)
  INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
  VALUES
    (v_user_id, v_tenant_id, v_school_id, 'admin'::app_role),
    (v_user_id, v_tenant_id, v_school_id, 'principal'::app_role);

  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;

-- Step 4: Verify the fix
DO $$
BEGIN
  RAISE NOTICE '============================================================================';
  RAISE NOTICE '✓ Fix applied successfully!';
  RAISE NOTICE '✓ institution_level enum type: Created/Verified';
  RAISE NOTICE '✓ tenants.institution_level column: Created/Verified';
  RAISE NOTICE '✓ initialize_tenant_for_signup function: Updated';
  RAISE NOTICE '============================================================================';
  RAISE NOTICE 'You can now try the signup flow again.';
END $$;

