-- =====================================================
-- Migration #28: AUTO-CLEANUP ALL DUPLICATES AND ORPHANS
-- =====================================================
-- Purpose: Clean up ALL duplicate and orphaned data automatically
-- No user action required - this runs on push
-- =====================================================

-- STEP 1: Delete all orphaned profiles (no auth user)
DELETE FROM profiles 
WHERE id NOT IN (SELECT id FROM auth.users);

-- STEP 2: Delete all orphaned user_roles (no profile)
DELETE FROM user_roles 
WHERE user_id NOT IN (SELECT id FROM profiles);

-- STEP 3: Delete all orphaned onboarding_state (no auth user)
DELETE FROM onboarding_state 
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- STEP 4: Delete duplicate tenants - keep only the oldest one for each name
DELETE FROM tenants a
WHERE a.ctid NOT IN (
  SELECT MIN(ctid) 
  FROM tenants b 
  WHERE LOWER(b.name) = LOWER(a.name)
  GROUP BY LOWER(b.name)
);

-- STEP 5: Delete all TEST/TRIAL tenants older than 1 hour
DELETE FROM tenants
WHERE status = 'trial'
AND created_at < NOW() - INTERVAL '1 hour';

-- STEP 6: Clean up duplicate onboarding_state - keep newest
DELETE FROM onboarding_state a
WHERE a.ctid NOT IN (
  SELECT MAX(ctid)
  FROM onboarding_state b
  WHERE b.user_id = a.user_id
  AND b.persona = a.persona
);

-- STEP 7: Ensure unique constraints exist
ALTER TABLE tenants DROP CONSTRAINT IF EXISTS tenants_name_unique;
DROP INDEX IF EXISTS tenants_name_lower_unique;

-- Create a proper unique index on lowercase name
CREATE UNIQUE INDEX IF NOT EXISTS tenants_name_lower_unique ON tenants (LOWER(name));

-- STEP 8: Make slug generation automatic and handle conflicts
CREATE OR REPLACE FUNCTION generate_unique_slug(base_name TEXT)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  base_slug TEXT;
  final_slug TEXT;
  counter INTEGER := 0;
BEGIN
  -- Generate base slug
  base_slug := LOWER(REPLACE(REGEXP_REPLACE(base_name, '[^a-zA-Z0-9\s]', '', 'g'), ' ', '-'));
  final_slug := base_slug;
  
  -- Check for conflicts and add counter if needed
  WHILE EXISTS (SELECT 1 FROM tenants WHERE slug = final_slug) LOOP
    counter := counter + 1;
    final_slug := base_slug || '-' || counter;
  END LOOP;
  
  RETURN final_slug;
END;
$$;

-- STEP 9: Update RPC to use unique slug generation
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
  
  -- Generate unique slug
  v_slug := generate_unique_slug(p_organization_name);

  -- Create tenant with unique slug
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

  -- Create or update profile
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
  )
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email),
    updated_at = NOW();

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
  )
  ON CONFLICT DO NOTHING;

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

-- STEP 10: Update standalone signup too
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
  
  -- Generate unique slug
  v_slug := generate_unique_slug(p_school_name);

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

  -- Create or update profile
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
  )
  ON CONFLICT (id) DO UPDATE SET
    tenant_id = EXCLUDED.tenant_id,
    school_id = EXCLUDED.school_id,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
    email = COALESCE(EXCLUDED.email, profiles.email),
    updated_at = NOW();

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
  )
  ON CONFLICT DO NOTHING;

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
  RAISE NOTICE 'Migration 28: Auto-cleanup complete - database cleaned';
END $$;


