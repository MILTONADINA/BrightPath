-- =====================================================
-- Migration #26: FINAL FIX - Align Everything for Signup
-- =====================================================
-- Purpose: Fix ALL column mismatches once and for all
-- Issue: RPC uses 'country' but table has 'country_code'
-- =====================================================

-- STEP 1: Ensure tenants table has all required columns
-- The original schema has: country_code (not country)
-- Let's standardize on country_code everywhere

DO $$ 
BEGIN
    -- Add any missing columns to tenants that migration #23 tried to add
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='subscription_status') THEN
        ALTER TABLE tenants ADD COLUMN subscription_status TEXT DEFAULT 'active';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='subscription_tier') THEN
        ALTER TABLE tenants ADD COLUMN subscription_tier TEXT DEFAULT 'trial';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='max_schools') THEN
        ALTER TABLE tenants ADD COLUMN max_schools INTEGER DEFAULT 1;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='max_students') THEN
        ALTER TABLE tenants ADD COLUMN max_students INTEGER DEFAULT 100;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='max_staff') THEN
        ALTER TABLE tenants ADD COLUMN max_staff INTEGER DEFAULT 20;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='features') THEN
        ALTER TABLE tenants ADD COLUMN features JSONB DEFAULT '{}';
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='is_active') THEN
        ALTER TABLE tenants ADD COLUMN is_active BOOLEAN DEFAULT true;
    END IF;
END $$;

-- STEP 2: Fix RPC functions to use country_code (which exists)
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_group_signup(
  p_organization_name TEXT,
  p_country_code TEXT DEFAULT 'KE',
  p_currency TEXT DEFAULT 'KES',
  p_full_name TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id UUID;
  v_user_id UUID;
  v_profile_exists BOOLEAN;
  v_timezone TEXT;
  v_slug TEXT;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  v_timezone := CASE p_country_code
    WHEN 'KE' THEN 'Africa/Nairobi'
    WHEN 'UG' THEN 'Africa/Kampala'
    WHEN 'TZ' THEN 'Africa/Dar_es_Salaam'
    WHEN 'RW' THEN 'Africa/Kigali'
    WHEN 'NG' THEN 'Africa/Lagos'
    WHEN 'ZA' THEN 'Africa/Johannesburg'
    WHEN 'EG' THEN 'Africa/Cairo'
    ELSE 'Africa/Nairobi'
  END;
  
  -- Generate slug from org name
  v_slug := LOWER(REPLACE(REGEXP_REPLACE(p_organization_name, '[^a-zA-Z0-9\s]', '', 'g'), ' ', '-'));

  -- Create tenant using actual column names from schema
  BEGIN
    INSERT INTO tenants (
      name,
      type,
      slug,
      country_code,  -- CORRECT: Use country_code not country
      timezone,
      currency,
      status,
      is_active,
      created_at,
      updated_at
    ) VALUES (
      p_organization_name,
      'network',
      v_slug,
      p_country_code,
      v_timezone,
      p_currency,
      'trial',
      TRUE,
      NOW(),
      NOW()
    )
    RETURNING id INTO v_tenant_id;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'An organization with the name "%" already exists. Please choose a different name.', p_organization_name;
  END;

  -- Check if profile already exists
  SELECT EXISTS(
    SELECT 1 FROM profiles WHERE id = v_user_id
  ) INTO v_profile_exists;

  -- Create or update profile
  IF v_profile_exists THEN
    UPDATE profiles
    SET
      tenant_id = v_tenant_id,
      full_name = COALESCE(p_full_name, full_name),
      email = COALESCE(p_email, email),
      updated_at = NOW()
    WHERE id = v_user_id;
  ELSE
    INSERT INTO profiles (
      id,
      tenant_id,
      full_name,
      email,
      onboarding_complete,
      created_at,
      updated_at
    ) VALUES (
      v_user_id,
      v_tenant_id,
      p_full_name,
      p_email,
      FALSE,
      NOW(),
      NOW()
    );
  END IF;

  -- Create role
  IF NOT EXISTS(
    SELECT 1 FROM user_roles 
    WHERE user_id = v_user_id 
    AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO user_roles (
      user_id,
      tenant_id,
      role,
      created_at,
      updated_at
    ) VALUES (
      v_user_id,
      v_tenant_id,
      'owner',
      NOW(),
      NOW()
    );
  END IF;

  RETURN json_build_object(
    'success', TRUE,
    'tenant_id', v_tenant_id,
    'user_id', v_user_id,
    'message', 'Tenant initialized for group signup'
  );

EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to initialize tenant for group: %', SQLERRM;
END;
$$;

-- STEP 3: Fix standalone signup RPC
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name TEXT,
  p_country_code TEXT DEFAULT 'KE',
  p_currency TEXT DEFAULT 'KES',
  p_school_type TEXT DEFAULT 'secondary',
  p_full_name TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant_id UUID;
  v_organization_id UUID;
  v_user_id UUID;
  v_profile_exists BOOLEAN;
  v_timezone TEXT;
  v_slug TEXT;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  v_timezone := CASE p_country_code
    WHEN 'KE' THEN 'Africa/Nairobi'
    WHEN 'UG' THEN 'Africa/Kampala'
    WHEN 'TZ' THEN 'Africa/Dar_es_Salaam'
    WHEN 'RW' THEN 'Africa/Kigali'
    WHEN 'NG' THEN 'Africa/Lagos'
    WHEN 'ZA' THEN 'Africa/Johannesburg'
    WHEN 'EG' THEN 'Africa/Cairo'
    ELSE 'Africa/Nairobi'
  END;
  
  -- Generate slug from school name
  v_slug := LOWER(REPLACE(REGEXP_REPLACE(p_school_name, '[^a-zA-Z0-9\s]', '', 'g'), ' ', '-'));

  -- Create tenant using actual column names
  BEGIN
    INSERT INTO tenants (
      name,
      type,
      slug,
      country_code,  -- CORRECT: Use country_code not country
      timezone,
      currency,
      status,
      is_active,
      created_at,
      updated_at
    ) VALUES (
      p_school_name,
      'standalone',
      v_slug,
      p_country_code,
      v_timezone,
      p_currency,
      'trial',
      TRUE,
      NOW(),
      NOW()
    )
    RETURNING id INTO v_tenant_id;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'A school with the name "%" already exists. Please choose a different name.', p_school_name;
  END;

  -- Create organization
  INSERT INTO organizations (
    tenant_id,
    name,
    type,
    code,
    settings,
    created_at,
    updated_at
  ) VALUES (
    v_tenant_id,
    p_school_name,
    p_school_type,
    UPPER(SUBSTRING(v_slug, 1, 10)),
    '{}',
    NOW(),
    NOW()
  )
  RETURNING id INTO v_organization_id;

  -- Check if profile already exists
  SELECT EXISTS(
    SELECT 1 FROM profiles WHERE id = v_user_id
  ) INTO v_profile_exists;

  -- Create or update profile
  IF v_profile_exists THEN
    UPDATE profiles
    SET
      tenant_id = v_tenant_id,
      school_id = v_organization_id,
      full_name = COALESCE(p_full_name, full_name),
      email = COALESCE(p_email, email),
      updated_at = NOW()
    WHERE id = v_user_id;
  ELSE
    INSERT INTO profiles (
      id,
      tenant_id,
      school_id,
      full_name,
      email,
      onboarding_complete,
      created_at,
      updated_at
    ) VALUES (
      v_user_id,
      v_tenant_id,
      v_organization_id,
      p_full_name,
      p_email,
      FALSE,
      NOW(),
      NOW()
    );
  END IF;

  -- Create role
  IF NOT EXISTS(
    SELECT 1 FROM user_roles 
    WHERE user_id = v_user_id 
    AND tenant_id = v_tenant_id
  ) THEN
    INSERT INTO user_roles (
      user_id,
      tenant_id,
      school_id,
      role,
      created_at,
      updated_at
    ) VALUES (
      v_user_id,
      v_tenant_id,
      v_organization_id,
      'owner',
      NOW(),
      NOW()
    );
  END IF;

  RETURN json_build_object(
    'success', TRUE,
    'tenant_id', v_tenant_id,
    'organization_id', v_organization_id,
    'user_id', v_user_id,
    'message', 'Tenant initialized successfully'
  );

EXCEPTION
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to initialize tenant: %', SQLERRM;
END;
$$;

-- Log completion
DO $$ BEGIN RAISE NOTICE 'Migration 26: Final signup fix completed'; END $$;


