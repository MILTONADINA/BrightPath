-- Fix create_staff_with_profile to include employee_number
-- This function was missing the employee_number parameter causing foreign key errors

CREATE OR REPLACE FUNCTION public.create_staff_with_profile(
  p_full_name text,
  p_email text,
  p_phone text,
  p_department_id uuid,
  p_hire_date date
)
RETURNS TABLE(staff_id uuid, profile_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_profile_id uuid;
  v_staff_id uuid;
  v_user_tenant_id uuid;
  v_user_school_id uuid;
  v_employee_number text;
  v_counter int;
BEGIN
  -- Get the calling user's tenant and school
  SELECT tenant_id, school_id INTO v_user_tenant_id, v_user_school_id
  FROM public.profiles
  WHERE id = auth.uid();

  IF v_user_tenant_id IS NULL OR v_user_school_id IS NULL THEN
    RAISE EXCEPTION 'User profile not found or missing tenant/school information';
  END IF;

  -- Generate unique employee number
  -- Format: EMP-YYYYMMDD-XXX (e.g., EMP-20251017-001)
  SELECT COUNT(*) + 1 INTO v_counter
  FROM public.staff s
  INNER JOIN public.profiles p ON p.id = s.profile_id
  WHERE p.school_id = v_user_school_id;
  
  v_employee_number := 'EMP-' || to_char(CURRENT_DATE, 'YYYYMMDD') || '-' || LPAD(v_counter::text, 3, '0');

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
    employee_number,
    department_id,
    hire_date
  ) VALUES (
    v_profile_id,
    v_employee_number,
    p_department_id,
    p_hire_date
  ) RETURNING id INTO v_staff_id;

  RETURN QUERY SELECT v_staff_id, v_profile_id;
END;
$function$;