-- BrightPath / SchoolHub Africa - Create Student Function
-- Created: 2025-01-20

CREATE OR REPLACE FUNCTION create_student_with_profile(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_date_of_birth DATE,
  p_gender TEXT,
  p_admission_number TEXT,
  p_admission_date DATE,
  p_guardian_name TEXT DEFAULT NULL,
  p_guardian_email TEXT DEFAULT NULL,
  p_guardian_phone TEXT DEFAULT NULL,
  p_guardian_relationship TEXT DEFAULT NULL,
  p_medical_info TEXT DEFAULT NULL
)
RETURNS TABLE(profile_id UUID, student_id UUID) AS $$
DECLARE
  v_profile_id UUID;
  v_student_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
  v_guardian_id UUID;
  v_auth_user_id UUID;
BEGIN
  SELECT tenant_id, school_id INTO v_tenant_id, v_school_id
  FROM profiles
  WHERE id = auth.uid();

  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'User must have a tenant';
  END IF;

  INSERT INTO profiles (id, full_name, email, phone, tenant_id, school_id, role, date_of_birth, gender)
  VALUES (gen_random_uuid(), p_full_name, p_email, p_phone, v_tenant_id, v_school_id, 'student', p_date_of_birth, p_gender)
  RETURNING id INTO v_profile_id;

  INSERT INTO students (profile_id, tenant_id, admission_number, admission_date, medical_info, status)
  VALUES (v_profile_id, v_tenant_id, p_admission_number, p_admission_date, p_medical_info, 'active')
  RETURNING id INTO v_student_id;

  IF p_guardian_name IS NOT NULL AND p_guardian_email IS NOT NULL THEN
    SELECT id INTO v_auth_user_id
    FROM profiles
    WHERE email = p_guardian_email AND tenant_id = v_tenant_id
    LIMIT 1;

    IF v_auth_user_id IS NULL THEN
      INSERT INTO profiles (id, full_name, email, phone, tenant_id, school_id, role)
      VALUES (gen_random_uuid(), p_guardian_name, p_guardian_email, p_guardian_phone, v_tenant_id, v_school_id, 'parent')
      RETURNING id INTO v_auth_user_id;
    END IF;

    INSERT INTO guardians (profile_id, tenant_id, relationship, is_primary, emergency_contact)
    VALUES (v_auth_user_id, v_tenant_id, COALESCE(p_guardian_relationship, 'parent'), true, true)
    ON CONFLICT (profile_id) DO NOTHING
    RETURNING id INTO v_guardian_id;

    IF v_guardian_id IS NOT NULL THEN
      INSERT INTO student_guardians (student_id, guardian_id, tenant_id, relationship, is_primary)
      VALUES (v_student_id, v_guardian_id, v_tenant_id, COALESCE(p_guardian_relationship, 'parent'), true)
      ON CONFLICT (student_id, guardian_id) DO NOTHING;
    END IF;
  END IF;

  RETURN QUERY SELECT v_profile_id, v_student_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION create_student_with_profile TO authenticated;

