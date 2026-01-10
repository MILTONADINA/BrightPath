-- =====================================================
-- BrightPath - Final Onboarding Fixes
-- =====================================================
-- Description: Additional constraints and improvements for 100% audit resolution
-- Fixes: CRITICAL-004 (tenant uniqueness constraint)
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- =====================================================
-- CRITICAL-004 FIX: Add UNIQUE constraint on tenant name
-- =====================================================
-- This prevents race conditions where two users create tenants
-- with the same name simultaneously. The RPC check alone is not
-- sufficient under high concurrent load.

-- First, check if there are any duplicate names (cleanup if needed)
-- This should return 0 rows in a fresh database
DO $$
DECLARE
  duplicate_count INTEGER;
BEGIN
  SELECT COUNT(*)
  INTO duplicate_count
  FROM (
    SELECT name
    FROM tenants
    GROUP BY name
    HAVING COUNT(*) > 1
  ) AS duplicates;
  
  IF duplicate_count > 0 THEN
    RAISE WARNING 'Found % duplicate tenant names. Please resolve manually before adding constraint.', duplicate_count;
  END IF;
END $$;

-- Add unique constraint on tenant name
-- This ensures database-level enforcement of uniqueness
ALTER TABLE tenants 
ADD CONSTRAINT tenants_name_unique UNIQUE (name);

-- Add index for performance (unique constraints automatically create indexes, but explicit is clearer)
-- This is automatically created by the UNIQUE constraint above, so this is just documentation

COMMENT ON CONSTRAINT tenants_name_unique ON tenants IS 
'Ensures tenant names are globally unique to prevent account conflicts and race conditions during signup';

-- =====================================================
-- Additional improvement: Case-insensitive uniqueness
-- =====================================================
-- Add a functional index for case-insensitive uniqueness
-- This prevents "My School" and "my school" from being different tenants

CREATE UNIQUE INDEX tenants_name_lower_unique 
ON tenants (LOWER(name));

COMMENT ON INDEX tenants_name_lower_unique IS 
'Case-insensitive uniqueness for tenant names - prevents "School A" and "school a" from both existing';

-- =====================================================
-- Update RPC functions to use better error messages
-- =====================================================

-- Update initialize_tenant_for_signup to give better error on duplicate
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

  -- Create tenant (unique constraint will prevent duplicates)
  BEGIN
    INSERT INTO tenants (
      name,
      type,
      country_code,
      timezone,
      currency,
      is_active,
      created_at,
      updated_at
    ) VALUES (
      p_school_name,
      'standalone',
      p_country_code,
      v_timezone,
      p_currency,
      TRUE,
      NOW(),
      NOW()
    )
    RETURNING id INTO v_tenant_id;
  EXCEPTION
    WHEN unique_violation THEN
      RAISE EXCEPTION 'A school with the name "%" already exists. Please choose a different name.', p_school_name;
  END;

  -- Create organization for this tenant
  INSERT INTO organizations (
    tenant_id,
    name,
    type,
    country_code,
    currency,
    is_active,
    created_at,
    updated_at
  ) VALUES (
    v_tenant_id,
    p_school_name,
    'standalone',
    p_country_code,
    p_currency,
    TRUE,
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

  -- Check if role already exists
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

-- Update initialize_tenant_for_group_signup with better error handling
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

  -- Create tenant (unique constraint will prevent duplicates)
  BEGIN
    INSERT INTO tenants (
      name,
      type,
      country_code,
      timezone,
      currency,
      is_active,
      created_at,
      updated_at
    ) VALUES (
      p_organization_name,
      'network',
      p_country_code,
      v_timezone,
      p_currency,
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

  -- Check if role already exists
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


