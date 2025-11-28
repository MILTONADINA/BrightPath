-- BrightPath / SchoolHub Africa - Create Staff Atomic Function
-- Created: 2025-01-20

CREATE OR REPLACE FUNCTION create_staff_member_atomic(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_role TEXT,
  p_department_id TEXT,
  p_hire_date DATE
)
RETURNS JSON AS $$
DECLARE
  v_profile_id UUID;
  v_staff_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
  v_dept_id UUID;
BEGIN
  SELECT tenant_id, school_id INTO v_tenant_id, v_school_id
  FROM profiles
  WHERE id = auth.uid();

  IF v_tenant_id IS NULL THEN
    RETURN json_build_object('success', false, 'error', 'User must have a tenant');
  END IF;

  IF p_department_id != '' THEN
    v_dept_id := p_department_id::UUID;
  END IF;

  IF p_role = 'principal' THEN
    IF EXISTS (SELECT 1 FROM staff s JOIN profiles p ON s.profile_id = p.id WHERE p.tenant_id = v_tenant_id AND p.role = 'principal' AND s.status = 'active') THEN
      RETURN json_build_object('success', false, 'error', 'A principal already exists for this tenant');
    END IF;
  END IF;

  INSERT INTO profiles (id, full_name, email, phone, tenant_id, school_id, role)
  VALUES (gen_random_uuid(), p_full_name, p_email, p_phone, v_tenant_id, v_school_id, p_role)
  RETURNING id INTO v_profile_id;

  INSERT INTO staff (profile_id, tenant_id, department_id, hire_date, status)
  VALUES (v_profile_id, v_tenant_id, v_dept_id, p_hire_date, 'active')
  RETURNING id INTO v_staff_id;

  INSERT INTO user_roles (user_id, role, tenant_id, school_id, department_id)
  VALUES (v_profile_id, p_role, v_tenant_id, v_school_id, v_dept_id)
  ON CONFLICT (user_id, role, tenant_id, school_id) DO NOTHING;

  RETURN json_build_object('success', true, 'profile_id', v_profile_id, 'staff_id', v_staff_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

