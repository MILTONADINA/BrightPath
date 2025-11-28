-- BrightPath / SchoolHub Africa - Tenant Signup Functions
-- Created: 2025-01-20

-- Initialize tenant for signup (standalone school)
CREATE OR REPLACE FUNCTION initialize_tenant_for_signup(
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, school_id UUID) AS $$
DECLARE
  v_tenant_id UUID;
  v_school_id UUID;
  v_user_id UUID;
  v_org_id UUID;
BEGIN
  -- Get current user ID
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  -- Create organization (for potential future growth)
  INSERT INTO organizations (name, country_code, currency, created_at)
  VALUES (p_school_name, p_country_code, p_currency, NOW())
  RETURNING id INTO v_org_id;

  -- Create tenant
  INSERT INTO tenants (name, institution_level, country_code, currency, tier, active, created_at)
  VALUES (p_school_name, 'standalone', p_country_code, p_currency, 'free', true, NOW())
  RETURNING id INTO v_tenant_id;

  -- Create school
  INSERT INTO schools (tenant_id, name, created_at)
  VALUES (v_tenant_id, p_school_name, NOW())
  RETURNING id INTO v_school_id;

  -- Update profile with tenant and school
  UPDATE profiles
  SET tenant_id = v_tenant_id,
      school_id = v_school_id,
      role = 'principal'
  WHERE id = v_user_id;

  -- Create user role
  INSERT INTO user_roles (user_id, role, tenant_id, school_id)
  VALUES (v_user_id, 'principal', v_tenant_id, v_school_id)
  ON CONFLICT (user_id, role, tenant_id, school_id) DO NOTHING;

  -- Create default subscription (Free plan)
  INSERT INTO tenant_subscription (tenant_id, plan_code, status, started_at)
  VALUES (v_tenant_id, 'free', 'active', NOW())
  ON CONFLICT DO NOTHING;

  -- Initialize communication permissions (if function exists)
  BEGIN
    PERFORM initialize_communication_permissions(v_tenant_id);
  EXCEPTION
    WHEN undefined_function THEN
      -- Function doesn't exist yet, skip (will be created later)
      NULL;
  END;

  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

