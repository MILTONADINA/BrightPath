-- =====================================================
-- BrightPath - Signup RPC Functions
-- =====================================================
-- Description: RPC functions for standalone and group signup flows
-- Fixes: BLOCKER-001, BLOCKER-002 from onboarding audit
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- =====================================================
-- FUNCTION: initialize_tenant_for_signup
-- =====================================================
-- Purpose: Initialize a complete tenant setup for standalone school signup
-- Used by: SchoolAdminSignup.tsx (standalone flow)
-- Creates: tenant, organization, profile, role assignment
-- Returns: JSON with tenant_id, organization_id, profile status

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
  -- Get current user ID
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  -- Get timezone for country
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

  -- Check if tenant with this school name already exists
  SELECT id INTO v_tenant_id
  FROM tenants
  WHERE name = p_school_name
  LIMIT 1;

  IF v_tenant_id IS NOT NULL THEN
    RAISE EXCEPTION 'A school with this name already exists';
  END IF;

  -- Create tenant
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

  -- Check if role already exists for this user
  IF NOT EXISTS(
    SELECT 1 FROM user_roles 
    WHERE user_id = v_user_id 
    AND tenant_id = v_tenant_id
  ) THEN
    -- Assign owner role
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

  -- Return success
  RETURN json_build_object(
    'success', TRUE,
    'tenant_id', v_tenant_id,
    'organization_id', v_organization_id,
    'user_id', v_user_id,
    'message', 'Tenant initialized successfully'
  );

EXCEPTION
  WHEN OTHERS THEN
    -- Rollback happens automatically for exceptions in transactions
    RAISE EXCEPTION 'Failed to initialize tenant: %', SQLERRM;
END;
$$;

-- =====================================================
-- FUNCTION: initialize_tenant_for_group_signup
-- =====================================================
-- Purpose: Initialize tenant for group/network signup (no organization yet)
-- Used by: SchoolAdminSignup.tsx (group flow)
-- Creates: tenant, profile (organization created later in onboarding)
-- Returns: JSON with tenant_id, profile status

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
  -- Get current user ID
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  -- Get timezone for country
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

  -- Check if tenant with this organization name already exists
  SELECT id INTO v_tenant_id
  FROM tenants
  WHERE name = p_organization_name
  LIMIT 1;

  IF v_tenant_id IS NOT NULL THEN
    RAISE EXCEPTION 'An organization with this name already exists';
  END IF;

  -- Create tenant for the network/group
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

  -- Check if profile already exists
  SELECT EXISTS(
    SELECT 1 FROM profiles WHERE id = v_user_id
  ) INTO v_profile_exists;

  -- Create or update profile (no school_id yet for group setup)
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
    -- Assign organization owner role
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

  -- Return success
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

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON FUNCTION public.initialize_tenant_for_signup IS 
'Initialize complete tenant setup for standalone school signup. Creates tenant, organization, profile, and assigns owner role.';

COMMENT ON FUNCTION public.initialize_tenant_for_group_signup IS 
'Initialize tenant for group/network signup. Creates tenant and profile. Organization and schools are added in subsequent onboarding steps.';


