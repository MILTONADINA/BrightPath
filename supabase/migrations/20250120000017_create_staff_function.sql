-- BrightPath / SchoolHub Africa - Create Staff Function
-- Created: 2025-01-20

CREATE OR REPLACE FUNCTION create_staff_with_profile(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_department_id UUID,
  p_hire_date DATE
)
RETURNS TABLE(profile_id UUID, staff_id UUID) AS $$
DECLARE
  v_profile_id UUID;
  v_staff_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
BEGIN
  SELECT tenant_id, school_id INTO v_tenant_id, v_school_id
  FROM profiles
  WHERE id = auth.uid();

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'User must have a tenant';
  END IF;

  INSERT INTO profiles (id, full_name, email, phone, tenant_id, school_id, role)
  VALUES (gen_random_uuid(), p_full_name, p_email, p_phone, v_tenant_id, v_school_id, 'teacher')
  RETURNING id INTO v_profile_id;

  INSERT INTO staff (profile_id, tenant_id, department_id, hire_date, status)
  VALUES (v_profile_id, v_tenant_id, p_department_id, p_hire_date, 'active')
  RETURNING id INTO v_staff_id;

  INSERT INTO user_roles (user_id, role, tenant_id, school_id, department_id)
  VALUES (v_profile_id, 'teacher', v_tenant_id, v_school_id, p_department_id)
  ON CONFLICT (user_id, role, tenant_id, school_id) DO NOTHING;

  RETURN QUERY SELECT v_profile_id, v_staff_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

