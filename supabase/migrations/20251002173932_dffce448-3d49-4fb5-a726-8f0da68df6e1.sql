-- Security Fix 1: Add search_path to functions that don't have it

-- Fix initialize_tenant_for_signup function
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name text,
  p_country_code text,
  p_currency text,
  p_school_type text,
  p_full_name text,
  p_email text
)
RETURNS TABLE(tenant_id uuid, school_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_school_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  -- Idempotency: if profile already exists, return linked tenant/school
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = v_user_id) THEN
    SELECT tenant_id, school_id INTO v_tenant_id, v_school_id FROM public.profiles WHERE id = v_user_id;
    RETURN QUERY SELECT v_tenant_id, v_school_id;
    RETURN;
  END IF;

  -- Create tenant
  INSERT INTO public.tenants (name, country_code, currency)
  VALUES (p_school_name, p_country_code, p_currency)
  RETURNING id INTO v_tenant_id;

  -- Create school
  INSERT INTO public.schools (tenant_id, name, type)
  VALUES (v_tenant_id, p_school_name, p_school_type)
  RETURNING id INTO v_school_id;

  -- Create profile
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email)
  VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email);

  -- Assign both owner and admin roles
  INSERT INTO public.user_roles (user_id, role, school_id)
  VALUES 
    (v_user_id, 'owner'::app_role, v_school_id),
    (v_user_id, 'admin'::app_role, v_school_id);

  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$function$;

-- Fix create_student_with_profile function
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
AS $function$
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
$function$;

-- Fix update_updated_at_column function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

-- Fix get_overdue_invoices function
CREATE OR REPLACE FUNCTION public.get_overdue_invoices(days_overdue integer DEFAULT 7)
RETURNS TABLE(
  invoice_id uuid,
  student_id uuid,
  tenant_id uuid,
  total_amount numeric,
  paid_amount numeric,
  balance numeric,
  due_date date,
  days_past_due integer,
  student_name text,
  guardian_phone text,
  guardian_email text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT 
    i.id as invoice_id,
    i.student_id,
    p.tenant_id,
    i.total_amount,
    i.paid_amount,
    (i.total_amount - COALESCE(i.paid_amount, 0)) as balance,
    i.due_date,
    (CURRENT_DATE - i.due_date) as days_past_due,
    p.full_name as student_name,
    s.guardian_phone,
    s.guardian_email
  FROM invoices i
  JOIN students s ON s.id = i.student_id
  JOIN profiles p ON p.id = s.profile_id
  WHERE i.status = 'pending'::invoice_status
    AND i.due_date < CURRENT_DATE
    AND (CURRENT_DATE - i.due_date) >= days_overdue
    AND (i.total_amount - COALESCE(i.paid_amount, 0)) > 0
  ORDER BY i.due_date ASC;
$function$;

-- Fix compute_mean_scores function
CREATE OR REPLACE FUNCTION public.compute_mean_scores(p_term_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  -- Compute department means
  INSERT INTO public.mean_score_cache (tenant_id, scope, scope_id, subject_code, term_id, mean_value)
  SELECT 
    d.tenant_id,
    'department'::TEXT,
    d.id,
    c.code,
    p_term_id,
    AVG(g.score)
  FROM departments d
  JOIN courses c ON c.department_id = d.id
  JOIN assessments a ON a.course_id = c.id AND a.term_id = p_term_id
  JOIN grades g ON g.assessment_id = a.id
  GROUP BY d.tenant_id, d.id, c.code
  ON CONFLICT (tenant_id, scope, scope_id, subject_code, term_id)
  DO UPDATE SET mean_value = EXCLUDED.mean_value, computed_at = now();

  -- Compute class means
  INSERT INTO public.mean_score_cache (tenant_id, scope, scope_id, subject_code, term_id, mean_value)
  SELECT 
    cs.tenant_id,
    'class'::TEXT,
    cs.id,
    c.code,
    p_term_id,
    AVG(g.score)
  FROM class_sections cs
  JOIN assessments a ON a.class_section_id = cs.id AND a.term_id = p_term_id
  JOIN courses c ON c.id = a.course_id
  JOIN grades g ON g.assessment_id = a.id
  GROUP BY cs.tenant_id, cs.id, c.code
  ON CONFLICT (tenant_id, scope, scope_id, subject_code, term_id)
  DO UPDATE SET mean_value = EXCLUDED.mean_value, computed_at = now();
END;
$function$;

-- Security Fix 2: Move extensions from public to extensions schema
-- Create extensions schema if it doesn't exist
CREATE SCHEMA IF NOT EXISTS extensions;

-- Move any extensions that might be in public to extensions
-- Common extensions that might be present
DO $$
BEGIN
  -- Try to move pg_trgm if it exists in public
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm' AND extnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) THEN
    ALTER EXTENSION pg_trgm SET SCHEMA extensions;
  END IF;

  -- Try to move uuid-ossp if it exists in public
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'uuid-ossp' AND extnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) THEN
    ALTER EXTENSION "uuid-ossp" SET SCHEMA extensions;
  END IF;

  -- Try to move pgcrypto if it exists in public
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pgcrypto' AND extnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')) THEN
    ALTER EXTENSION pgcrypto SET SCHEMA extensions;
  END IF;
END $$;