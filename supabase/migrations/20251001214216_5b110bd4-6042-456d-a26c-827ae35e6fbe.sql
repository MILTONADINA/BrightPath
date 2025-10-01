-- Fix the create_student_with_profile function to generate UUID explicitly
CREATE OR REPLACE FUNCTION public.create_student_with_profile(
  p_full_name text,
  p_email text,
  p_phone text,
  p_date_of_birth date,
  p_gender text,
  p_admission_number text,
  p_admission_date date,
  p_guardian_name text,
  p_guardian_phone text,
  p_guardian_email text,
  p_guardian_relationship text,
  p_medical_info text
)
RETURNS TABLE(student_id uuid, profile_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id uuid;
  v_student_id uuid;
  v_user_tenant_id uuid;
  v_user_school_id uuid;
BEGIN
  -- Get the calling user's tenant and school
  SELECT tenant_id, school_id INTO v_user_tenant_id, v_user_school_id
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_user_tenant_id IS NULL OR v_user_school_id IS NULL THEN
    RAISE EXCEPTION 'User profile not found or missing tenant/school information';
  END IF;

  -- Generate UUID for profile
  v_profile_id := gen_random_uuid();

  -- Create profile with explicit ID
  INSERT INTO public.profiles (
    id,
    tenant_id,
    school_id,
    full_name,
    email,
    phone,
    date_of_birth,
    gender
  ) VALUES (
    v_profile_id,
    v_user_tenant_id,
    v_user_school_id,
    p_full_name,
    p_email,
    p_phone,
    p_date_of_birth,
    p_gender
  );

  -- Create student
  INSERT INTO public.students (
    profile_id,
    admission_number,
    admission_date,
    status,
    guardian_name,
    guardian_phone,
    guardian_email,
    guardian_relationship,
    medical_info
  ) VALUES (
    v_profile_id,
    p_admission_number,
    p_admission_date,
    'active'::student_status,
    p_guardian_name,
    p_guardian_phone,
    p_guardian_email,
    p_guardian_relationship,
    p_medical_info
  ) RETURNING id INTO v_student_id;

  RETURN QUERY SELECT v_student_id, v_profile_id;
END;
$$;