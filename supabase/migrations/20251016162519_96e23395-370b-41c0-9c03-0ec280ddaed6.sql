-- Create RPC function for staff creation with profile
CREATE OR REPLACE FUNCTION public.create_staff_with_profile(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_department_id UUID,
  p_hire_date DATE
)
RETURNS TABLE(staff_id UUID, profile_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile_id UUID;
  v_staff_id UUID;
  v_user_tenant_id UUID;
  v_user_school_id UUID;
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
    phone
  ) VALUES (
    v_profile_id,
    v_user_tenant_id,
    v_user_school_id,
    p_full_name,
    p_email,
    p_phone
  );

  -- Create staff
  INSERT INTO public.staff (
    profile_id,
    department_id,
    hire_date,
    status
  ) VALUES (
    v_profile_id,
    p_department_id,
    p_hire_date,
    'active'
  ) RETURNING id INTO v_staff_id;

  RETURN QUERY SELECT v_staff_id, v_profile_id;
END;
$$;