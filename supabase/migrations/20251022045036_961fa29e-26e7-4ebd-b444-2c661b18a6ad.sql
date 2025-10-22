-- Create RPC function to create staff with profile atomically
CREATE OR REPLACE FUNCTION public.create_staff_member_atomic(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_role app_role,
  p_department_id UUID,
  p_hire_date DATE
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_staff_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
  v_employee_number TEXT;
  v_counter INT;
BEGIN
  -- Get calling user's context
  SELECT tenant_id, school_id INTO v_tenant_id, v_school_id
  FROM profiles WHERE id = auth.uid();
  
  IF v_tenant_id IS NULL OR v_school_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'User context (tenant/school) not found');
  END IF;
  
  -- Enforce principal uniqueness
  IF p_role = 'principal' THEN
    IF EXISTS (
      SELECT 1 FROM user_roles
      WHERE school_id = v_school_id AND role = 'principal'
    ) THEN
      RETURN jsonb_build_object('success', false, 'error', 'A principal already exists for this school');
    END IF;
  END IF;
  
  -- Enforce HOD department requirement
  IF p_role = 'hod' AND p_department_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'HOD must have a department assigned');
  END IF;
  
  -- Generate employee number
  SELECT COALESCE(MAX(CAST(SUBSTRING(employee_number FROM '\d+$') AS INTEGER)), 0) + 1
  INTO v_counter
  FROM staff s
  JOIN profiles p ON p.id = s.profile_id
  WHERE p.school_id = v_school_id;
  
  v_employee_number := 'EMP-' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(v_counter::TEXT, 3, '0');
  
  -- Check for duplicate email
  IF EXISTS (SELECT 1 FROM profiles WHERE email = p_email) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Email already exists');
  END IF;
  
  -- Create profile
  v_profile_id := gen_random_uuid();
  INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone)
  VALUES (v_profile_id, v_tenant_id, v_school_id, p_full_name, p_email, p_phone);
  
  -- Create staff record
  INSERT INTO staff (profile_id, employee_number, hire_date)
  VALUES (v_profile_id, v_employee_number, p_hire_date)
  RETURNING id INTO v_staff_id;
  
  -- Assign role
  INSERT INTO user_roles (user_id, tenant_id, school_id, role)
  VALUES (v_profile_id, v_tenant_id, v_school_id, p_role);
  
  -- Link to department if provided
  IF p_department_id IS NOT NULL THEN
    INSERT INTO staff_departments (staff_id, department_id, is_primary)
    VALUES (v_staff_id, p_department_id, true);
  END IF;
  
  RETURN jsonb_build_object(
    'success', true,
    'staff_id', v_staff_id,
    'profile_id', v_profile_id,
    'employee_number', v_employee_number
  );
END;
$$;