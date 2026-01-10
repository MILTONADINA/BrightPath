-- =====================================================
-- Migration #29: NUCLEAR CLEANUP - DELETE EVERYTHING
-- =====================================================
-- Delete ALL user data and fix RPC once and for all
-- =====================================================

-- STEP 1: DELETE EVERYTHING (except auth.users)
TRUNCATE TABLE user_roles CASCADE;
TRUNCATE TABLE profiles CASCADE;
TRUNCATE TABLE onboarding_state CASCADE;
TRUNCATE TABLE user_identity CASCADE;
TRUNCATE TABLE notification_preferences CASCADE;
TRUNCATE TABLE user_accessibility_preferences CASCADE;
TRUNCATE TABLE organizations CASCADE;
TRUNCATE TABLE tenants CASCADE;

-- STEP 2: Fix RPC to DELETE old tenant before creating new one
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
  v_old_tenant_id UUID;
  v_timezone TEXT;
  v_slug TEXT;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  -- DELETE any existing tenant for this user
  SELECT tenant_id INTO v_old_tenant_id FROM profiles WHERE id = v_user_id;
  IF v_old_tenant_id IS NOT NULL THEN
    DELETE FROM tenants WHERE id = v_old_tenant_id;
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
  
  -- Generate unique slug with timestamp
  v_slug := LOWER(REPLACE(REGEXP_REPLACE(p_organization_name, '[^a-zA-Z0-9\s]', '', 'g'), ' ', '-')) || '-' || EXTRACT(EPOCH FROM NOW())::TEXT;

  -- Create NEW tenant
  INSERT INTO tenants (
    name,
    type,
    slug,
    country_code,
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

  -- Create profile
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

  -- Create role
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

-- STEP 3: Fix standalone RPC the same way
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
  v_old_tenant_id UUID;
  v_timezone TEXT;
  v_slug TEXT;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  -- DELETE any existing tenant for this user
  SELECT tenant_id INTO v_old_tenant_id FROM profiles WHERE id = v_user_id;
  IF v_old_tenant_id IS NOT NULL THEN
    DELETE FROM tenants WHERE id = v_old_tenant_id;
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
  
  -- Generate unique slug with timestamp
  v_slug := LOWER(REPLACE(REGEXP_REPLACE(p_school_name, '[^a-zA-Z0-9\s]', '', 'g'), ' ', '-')) || '-' || EXTRACT(EPOCH FROM NOW())::TEXT;

  -- Create tenant
  INSERT INTO tenants (
    name,
    type,
    slug,
    country_code,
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

  -- Create profile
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

  -- Create role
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
DO $$ 
BEGIN 
  RAISE NOTICE 'Migration 29: NUCLEAR CLEANUP COMPLETE - All data deleted, RPC fixed';
END $$;


