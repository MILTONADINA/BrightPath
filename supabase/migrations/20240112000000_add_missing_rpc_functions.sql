-- 1. create_staff_member_atomic
CREATE OR REPLACE FUNCTION create_staff_member_atomic(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT DEFAULT '',
  p_role TEXT DEFAULT 'teacher',
  p_department_id TEXT DEFAULT '',
  p_hire_date TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id UUID;
  v_school_id UUID;
  v_profile_id UUID;
  v_staff_id UUID;
  v_dept_id UUID := NULL;
BEGIN
  SELECT tenant_id, school_id INTO v_tenant_id, v_school_id
  FROM profiles WHERE id = auth.uid();

  IF v_tenant_id IS NULL OR v_school_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Missing tenant or school context');
  END IF;

  IF p_department_id IS NOT NULL AND p_department_id != '' THEN
    BEGIN
      v_dept_id := p_department_id::UUID;
    EXCEPTION WHEN OTHERS THEN
      v_dept_id := NULL;
    END;
  END IF;

  IF p_role = 'principal' THEN
    IF EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN profiles p ON ur.user_id = p.id
      WHERE p.school_id = v_school_id AND ur.role = 'principal'
    ) THEN
      RETURN jsonb_build_object('success', false, 'error', 'A principal already exists for this school');
    END IF;
  END IF;

  v_profile_id := gen_random_uuid();

  INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone, onboarding_complete)
  VALUES (v_profile_id, v_tenant_id, v_school_id, p_full_name, p_email, NULLIF(p_phone, ''), true);

  INSERT INTO staff (id, profile_id, tenant_id, school_id, department_id, employee_number, hire_date, status)
  VALUES (
    gen_random_uuid(), v_profile_id, v_tenant_id, v_school_id, v_dept_id,
    'EMP-' || EXTRACT(EPOCH FROM NOW())::BIGINT,
    COALESCE(p_hire_date::DATE, CURRENT_DATE), 'active'
  )
  RETURNING id INTO v_staff_id;

  INSERT INTO user_roles (user_id, tenant_id, school_id, role)
  VALUES (v_profile_id, v_tenant_id, v_school_id, p_role::app_role);

  RETURN jsonb_build_object('success', true, 'staff_id', v_staff_id, 'profile_id', v_profile_id);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;
