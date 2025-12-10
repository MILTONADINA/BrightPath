


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."app_role" AS ENUM (
    'vendor',
    'platform_admin',
    'owner',
    'admin',
    'principal',
    'exam_officer',
    'finance',
    'hod',
    'teacher',
    'parent',
    'student',
    'school_admin'
);


ALTER TYPE "public"."app_role" OWNER TO "postgres";


CREATE TYPE "public"."assessment_status" AS ENUM (
    'draft',
    'published',
    'submitted',
    'verified',
    'released',
    'hod_verified',
    'exam_verified'
);


ALTER TYPE "public"."assessment_status" OWNER TO "postgres";


CREATE TYPE "public"."billing_cadence" AS ENUM (
    'monthly',
    'annual'
);


ALTER TYPE "public"."billing_cadence" OWNER TO "postgres";


CREATE TYPE "public"."billing_cycle" AS ENUM (
    'weekly',
    'monthly',
    'yearly'
);


ALTER TYPE "public"."billing_cycle" OWNER TO "postgres";


CREATE TYPE "public"."delegation_permission" AS ENUM (
    'verify_grades',
    'approve_courses',
    'send_communications',
    'view_reports',
    'manage_staff'
);


ALTER TYPE "public"."delegation_permission" OWNER TO "postgres";


CREATE TYPE "public"."feature_type" AS ENUM (
    'capability',
    'parameter',
    'addon'
);


ALTER TYPE "public"."feature_type" OWNER TO "postgres";


CREATE TYPE "public"."institution_level" AS ENUM (
    'primary',
    'secondary',
    'tvet',
    'university'
);


ALTER TYPE "public"."institution_level" OWNER TO "postgres";


CREATE TYPE "public"."invoice_status" AS ENUM (
    'draft',
    'pending',
    'paid',
    'overdue',
    'cancelled',
    'partial'
);


ALTER TYPE "public"."invoice_status" OWNER TO "postgres";


CREATE TYPE "public"."org_role" AS ENUM (
    'org_admin',
    'org_billing'
);


ALTER TYPE "public"."org_role" OWNER TO "postgres";


CREATE TYPE "public"."payment_method" AS ENUM (
    'mpesa',
    'mtn_momo',
    'airtel_money',
    'cash',
    'card',
    'bank_transfer'
);


ALTER TYPE "public"."payment_method" OWNER TO "postgres";


CREATE TYPE "public"."payment_method_enum" AS ENUM (
    'mpesa',
    'airtel_money',
    'airtel',
    'mtn_momo',
    'mtn',
    'stripe',
    'card',
    'cash',
    'bank_transfer'
);


ALTER TYPE "public"."payment_method_enum" OWNER TO "postgres";


CREATE TYPE "public"."payment_status" AS ENUM (
    'pending',
    'completed',
    'failed',
    'refunded'
);


ALTER TYPE "public"."payment_status" OWNER TO "postgres";


CREATE TYPE "public"."plan_status" AS ENUM (
    'active',
    'archived',
    'draft'
);


ALTER TYPE "public"."plan_status" OWNER TO "postgres";


CREATE TYPE "public"."plan_tier" AS ENUM (
    'free',
    'basic',
    'standard',
    'advanced',
    'starter',
    'growth',
    'enterprise',
    'custom'
);


ALTER TYPE "public"."plan_tier" OWNER TO "postgres";


CREATE TYPE "public"."pricing_rule_type" AS ENUM (
    'multi_school',
    'annual_prepay',
    'institution_multiplier',
    'custom'
);


ALTER TYPE "public"."pricing_rule_type" OWNER TO "postgres";


CREATE TYPE "public"."request_status" AS ENUM (
    'pending',
    'approved',
    'rejected',
    'cancelled'
);


ALTER TYPE "public"."request_status" OWNER TO "postgres";


CREATE TYPE "public"."student_status" AS ENUM (
    'active',
    'suspended',
    'graduated',
    'withdrawn'
);


ALTER TYPE "public"."student_status" OWNER TO "postgres";


CREATE TYPE "public"."subscription_status" AS ENUM (
    'active',
    'cancelled',
    'suspended',
    'trial'
);


ALTER TYPE "public"."subscription_status" OWNER TO "postgres";


CREATE TYPE "public"."tenant_tier" AS ENUM (
    'free',
    'silver',
    'gold',
    'platinum',
    'diamond',
    'custom'
);


ALTER TYPE "public"."tenant_tier" OWNER TO "postgres";


CREATE TYPE "public"."transfer_status" AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED',
    'CANCELLED'
);


ALTER TYPE "public"."transfer_status" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."acquire_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_lock_id UUID;
  v_existing RECORD;
BEGIN
  -- Check for existing lock
  SELECT * INTO v_existing FROM import_locks 
  WHERE tenant_id = p_tenant_id 
    AND entity_type = p_entity_type 
    AND released_at IS NULL
    AND expires_at > now();
    
  IF FOUND THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Lock already held',
      'locked_by', v_existing.locked_by,
      'expires_at', v_existing.expires_at
    );
  END IF;
  
  -- Create new lock
  INSERT INTO import_locks (tenant_id, entity_type, locked_by, expires_at)
  VALUES (p_tenant_id, p_entity_type, p_user_id, now() + interval '30 minutes')
  RETURNING id INTO v_lock_id;
  
  RETURN json_build_object('success', true, 'lock_id', v_lock_id);
END;
$$;


ALTER FUNCTION "public"."acquire_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."assign_hod"("p_department_id" "uuid", "p_new_hod_id" "uuid", "p_reason" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_old_hod_id UUID;
  v_tenant_id UUID;
BEGIN
  -- Get current HOD
  SELECT hod_id, tenant_id INTO v_old_hod_id, v_tenant_id 
  FROM departments WHERE id = p_department_id;
  
  -- Update department
  UPDATE departments SET hod_id = p_new_hod_id WHERE id = p_department_id;
  
  -- Create HOD assignment record
  INSERT INTO hod_assignments (tenant_id, department_id, hod_id, start_date, is_current)
  VALUES (v_tenant_id, p_department_id, p_new_hod_id, CURRENT_DATE, true);
  
  -- Mark previous as not current
  UPDATE hod_assignments SET is_current = false, end_date = CURRENT_DATE
  WHERE department_id = p_department_id AND hod_id = v_old_hod_id AND is_current = true;
  
  RETURN json_build_object(
    'success', true,
    'old_hod_id', v_old_hod_id,
    'new_hod_id', p_new_hod_id
  );
END;
$$;


ALTER FUNCTION "public"."assign_hod"("p_department_id" "uuid", "p_new_hod_id" "uuid", "p_reason" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."auto_enroll_core_subjects"("p_student_id" "uuid", "p_class_section_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN jsonb_build_object('success', true, 'enrolled_count', 0, 'message', 'Auto-enrollment not yet configured');
END;
$$;


ALTER FUNCTION "public"."auto_enroll_core_subjects"("p_student_id" "uuid", "p_class_section_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_and_increment_quota_atomic"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer DEFAULT 1) RETURNS json
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_result JSON;
BEGIN
  v_result := check_quota_available(p_tenant_id, p_counter_key, p_increment);
  
  IF (v_result->>'available')::boolean THEN
    INSERT INTO usage_counters (tenant_id, counter_key, counter_value, period_start)
    VALUES (p_tenant_id, p_counter_key, p_increment, CURRENT_DATE)
    ON CONFLICT (tenant_id, counter_key, period_start) 
    DO UPDATE SET counter_value = usage_counters.counter_value + p_increment;
  END IF;
  
  RETURN v_result;
END;
$$;


ALTER FUNCTION "public"."check_and_increment_quota_atomic"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_quota_available"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer DEFAULT 1) RETURNS json
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_current INTEGER;
  v_limit INTEGER;
  v_available BOOLEAN;
BEGIN
  -- Get current usage
  SELECT COALESCE(counter_value, 0) INTO v_current
  FROM usage_counters 
  WHERE tenant_id = p_tenant_id AND counter_key = p_counter_key;
  
  -- Get limit (placeholder - implement based on plan)
  v_limit := 1000; -- Default limit
  
  v_available := (COALESCE(v_current, 0) + p_increment) <= v_limit;
  
  RETURN json_build_object(
    'available', v_available,
    'current', COALESCE(v_current, 0),
    'limit', v_limit,
    'remaining', v_limit - COALESCE(v_current, 0)
  );
END;
$$;


ALTER FUNCTION "public"."check_quota_available"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_rate_limit"("p_endpoint_key" "text", "p_scope_id" "text", "p_scope_type" "text") RETURNS json
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_config RECORD;
  v_current INTEGER;
  v_window_start TIMESTAMPTZ;
BEGIN
  -- Get rate limit config
  SELECT * INTO v_config FROM rate_limit_configs 
  WHERE endpoint = p_endpoint_key AND is_active = true
  LIMIT 1;
  
  IF NOT FOUND THEN
    RETURN json_build_object('allowed', true, 'remaining', -1);
  END IF;
  
  v_window_start := now() - (v_config.window_seconds || ' seconds')::interval;
  
  -- Count requests in window
  SELECT COUNT(*) INTO v_current FROM rate_limit_log
  WHERE identifier = p_scope_id AND endpoint = p_endpoint_key AND created_at > v_window_start;
  
  -- Log this request
  INSERT INTO rate_limit_log (identifier, endpoint, window_start, blocked)
  VALUES (p_scope_id, p_endpoint_key, now(), v_current >= v_config.max_requests);
  
  RETURN json_build_object(
    'allowed', v_current < v_config.max_requests,
    'current', v_current,
    'limit', v_config.max_requests,
    'remaining', GREATEST(0, v_config.max_requests - v_current - 1),
    'reset_at', v_window_start + (v_config.window_seconds || ' seconds')::interval
  );
END;
$$;


ALTER FUNCTION "public"."check_rate_limit"("p_endpoint_key" "text", "p_scope_id" "text", "p_scope_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."compute_mean_scores"("p_term_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  -- This would compute and update mean scores for a term
  -- Simplified placeholder
  NULL;
END;
$$;


ALTER FUNCTION "public"."compute_mean_scores"("p_term_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_api_key"("p_name" "text", "p_scopes" "text"[] DEFAULT '{}'::"text"[]) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN jsonb_build_object('success', false, 'error', 'API key generation not yet configured');
END;
$$;


ALTER FUNCTION "public"."create_api_key"("p_name" "text", "p_scopes" "text"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_invoice_with_items"("p_student_id" "uuid", "p_term_id" "uuid", "p_items" json, "p_notes" "text", "p_due_date" "date") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_invoice_id UUID;
  v_total NUMERIC := 0;
  v_item RECORD;
  v_tenant_id UUID;
BEGIN
  -- Get tenant ID
  SELECT tenant_id INTO v_tenant_id FROM students WHERE id = p_student_id;
  
  -- Calculate total
  FOR v_item IN SELECT * FROM json_array_elements(p_items)
  LOOP
    v_total := v_total + (v_item.value->>'amount')::NUMERIC;
  END LOOP;
  
  -- Create invoice
  INSERT INTO invoices (tenant_id, student_id, term_id, total_amount, due_date, notes, status)
  VALUES (v_tenant_id, p_student_id, p_term_id, v_total, p_due_date, p_notes, 'pending')
  RETURNING id INTO v_invoice_id;
  
  -- Create invoice items
  FOR v_item IN SELECT * FROM json_array_elements(p_items)
  LOOP
    INSERT INTO invoice_items (invoice_id, description, unit_price, quantity, total_price)
    VALUES (
      v_invoice_id,
      v_item.value->>'description',
      (v_item.value->>'amount')::NUMERIC,
      1,
      (v_item.value->>'amount')::NUMERIC
    );
  END LOOP;
  
  RETURN json_build_object(
    'success', true,
    'invoice_id', v_invoice_id,
    'total', v_total
  );
END;
$$;


ALTER FUNCTION "public"."create_invoice_with_items"("p_student_id" "uuid", "p_term_id" "uuid", "p_items" json, "p_notes" "text", "p_due_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_staff_member_atomic"("p_full_name" "text", "p_email" "text", "p_phone" "text" DEFAULT ''::"text", "p_role" "text" DEFAULT 'teacher'::"text", "p_department_id" "text" DEFAULT ''::"text", "p_hire_date" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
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


ALTER FUNCTION "public"."create_staff_member_atomic"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_role" "text", "p_department_id" "text", "p_hire_date" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_staff_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_department_id" "uuid", "p_hire_date" "date") RETURNS TABLE("profile_id" "uuid", "staff_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_profile_id UUID;
  v_staff_id UUID;
  v_tenant_id UUID;
BEGIN
  -- Get tenant from department
  SELECT tenant_id INTO v_tenant_id FROM departments WHERE id = p_department_id;
  
  -- Create profile
  INSERT INTO profiles (tenant_id, full_name, email, phone)
  VALUES (v_tenant_id, p_full_name, p_email, p_phone)
  RETURNING id INTO v_profile_id;
  
  -- Create staff record
  INSERT INTO staff (tenant_id, profile_id, department_id, hire_date)
  VALUES (v_tenant_id, v_profile_id, p_department_id, p_hire_date)
  RETURNING id INTO v_staff_id;
  
  RETURN QUERY SELECT v_profile_id, v_staff_id;
END;
$$;


ALTER FUNCTION "public"."create_staff_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_department_id" "uuid", "p_hire_date" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_date_of_birth" "date", "p_gender" "text", "p_admission_number" "text", "p_admission_date" "date", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text" DEFAULT NULL::"text") RETURNS TABLE("profile_id" "uuid", "student_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_profile_id UUID;
  v_student_id UUID;
  v_tenant_id UUID;
BEGIN
  v_tenant_id := current_tenant_id();
  
  -- Create profile
  INSERT INTO profiles (tenant_id, full_name, email, phone)
  VALUES (v_tenant_id, p_full_name, p_email, p_phone)
  RETURNING id INTO v_profile_id;
  
  -- Create student record
  INSERT INTO students (tenant_id, profile_id, admission_number, date_of_birth, gender, admission_date, medical_info)
  VALUES (v_tenant_id, v_profile_id, p_admission_number, p_date_of_birth, p_gender, p_admission_date, p_medical_info)
  RETURNING id INTO v_student_id;
  
  -- Create guardian
  INSERT INTO guardians (tenant_id, first_name, last_name, phone, email, relationship, is_primary)
  VALUES (v_tenant_id, split_part(p_guardian_name, ' ', 1), split_part(p_guardian_name, ' ', 2), p_guardian_phone, p_guardian_email, p_guardian_relationship, true);
  
  RETURN QUERY SELECT v_profile_id, v_student_id;
END;
$$;


ALTER FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_date_of_birth" "date", "p_gender" "text", "p_admission_number" "text", "p_admission_date" "date", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_admission_number" "text", "p_admission_date" "date", "p_date_of_birth" "date", "p_gender" "text", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text" DEFAULT NULL::"text") RETURNS TABLE("profile_id" "uuid", "student_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_tenant_id UUID;
  v_school_id UUID;
  v_profile_id UUID;
  v_student_id UUID;
BEGIN
  SELECT tenant_id, school_id INTO v_tenant_id, v_school_id
  FROM profiles WHERE id = auth.uid();
  
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;
  
  -- Create profile (without linking to auth.users for students)
  v_profile_id := uuid_generate_v4();
  INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone, gender, date_of_birth)
  VALUES (v_profile_id, v_tenant_id, v_school_id, p_full_name, p_email, p_phone, p_gender, p_date_of_birth);
  
  -- Create student
  INSERT INTO students (
    profile_id, tenant_id, school_id, admission_number, admission_date,
    guardian_name, guardian_phone, guardian_email, guardian_relationship, medical_info
  )
  VALUES (
    v_profile_id, v_tenant_id, v_school_id, p_admission_number, p_admission_date,
    p_guardian_name, p_guardian_phone, p_guardian_email, p_guardian_relationship, p_medical_info
  )
  RETURNING id INTO v_student_id;
  
  RETURN QUERY SELECT v_profile_id, v_student_id;
END;
$$;


ALTER FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_admission_number" "text", "p_admission_date" "date", "p_date_of_birth" "date", "p_gender" "text", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."current_tenant_id"() RETURNS "uuid"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT COALESCE(
    current_setting('app.current_tenant_id', true)::UUID,
    (SELECT tenant_id FROM profiles WHERE id = auth.uid())
  );
$$;


ALTER FUNCTION "public"."current_tenant_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_receipt_number"("p_tenant_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $_$
DECLARE
  v_counter INTEGER;
BEGIN
  -- Get next counter
  SELECT COALESCE(MAX(CAST(SUBSTRING(receipt_number FROM '[0-9]+$') AS INTEGER)), 0) + 1
  INTO v_counter FROM receipts WHERE tenant_id = p_tenant_id;
  
  RETURN 'RCP-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(v_counter::TEXT, 5, '0');
END;
$_$;


ALTER FUNCTION "public"."generate_receipt_number"("p_tenant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_class_subjects"("p_class_section_id" "uuid") RETURNS TABLE("subject_id" "uuid", "subject_name" "text", "subject_code" "text", "is_core" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY SELECT s.id, s.name, s.code, false::BOOLEAN
  FROM subjects s JOIN courses c ON c.subject_id = s.id
  JOIN class_sections cs ON cs.program_id = c.program_id WHERE cs.id = p_class_section_id;
EXCEPTION WHEN OTHERS THEN
  RETURN;
END;
$$;


ALTER FUNCTION "public"."get_class_subjects"("p_class_section_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_effective_roles"("p_user_id" "uuid") RETURNS TABLE("role" "text", "tenant_id" "uuid", "school_id" "uuid", "department_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN QUERY SELECT ur.role::TEXT, ur.tenant_id, ur.school_id, ur.department_id
  FROM user_roles ur WHERE ur.user_id = p_user_id;
END;
$$;


ALTER FUNCTION "public"."get_effective_roles"("p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_event_attendees"("p_event_id" "uuid") RETURNS TABLE("user_id" "uuid", "full_name" "text", "email" "text", "phone" "text")
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    cea.user_id,
    p.full_name,
    p.email,
    p.phone
  FROM calendar_event_attendees cea
  JOIN profiles p ON cea.user_id = p.id
  WHERE cea.event_id = p_event_id;
END;
$$;


ALTER FUNCTION "public"."get_event_attendees"("p_event_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_network_analytics"("p_organization_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE v_school_count INTEGER := 0; v_student_count INTEGER := 0; v_staff_count INTEGER := 0;
BEGIN
  SELECT COUNT(*) INTO v_school_count FROM tenants t WHERE t.organization_id = p_organization_id;
  SELECT COUNT(*) INTO v_student_count FROM students s JOIN tenants t ON s.tenant_id = t.id WHERE t.organization_id = p_organization_id;
  SELECT COUNT(*) INTO v_staff_count FROM staff st JOIN tenants t ON st.tenant_id = t.id WHERE t.organization_id = p_organization_id;
  RETURN jsonb_build_object('school_count', v_school_count, 'student_count', v_student_count, 'staff_count', v_staff_count, 'calculated_at', NOW());
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('school_count', 0, 'student_count', 0, 'staff_count', 0, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."get_network_analytics"("p_organization_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_overdue_invoices"("days_overdue" integer DEFAULT 0) RETURNS TABLE("invoice_id" "uuid", "student_id" "uuid", "student_name" "text", "tenant_id" "uuid", "total_amount" numeric, "paid_amount" numeric, "balance" numeric, "due_date" "date", "days_past_due" integer, "guardian_email" "text", "guardian_phone" "text")
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    i.id AS invoice_id,
    i.student_id,
    p.full_name AS student_name,
    i.tenant_id,
    i.total_amount,
    COALESCE(i.paid_amount, 0) AS paid_amount,
    i.total_amount - COALESCE(i.paid_amount, 0) AS balance,
    i.due_date,
    (CURRENT_DATE - i.due_date)::INTEGER AS days_past_due,
    NULL::TEXT AS guardian_email,
    NULL::TEXT AS guardian_phone
  FROM invoices i
  JOIN students s ON i.student_id = s.id
  JOIN profiles p ON s.profile_id = p.id
  WHERE i.status IN ('pending', 'partial', 'overdue')
    AND i.due_date < CURRENT_DATE - days_overdue
  ORDER BY days_past_due DESC;
END;
$$;


ALTER FUNCTION "public"."get_overdue_invoices"("days_overdue" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_staff_departments"("p_staff_id" "uuid") RETURNS TABLE("department_id" "uuid", "department_name" "text", "department_code" "text", "is_primary" boolean)
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sd.department_id,
    d.name AS department_name,
    d.code AS department_code,
    sd.is_primary
  FROM staff_departments sd
  JOIN departments d ON sd.department_id = d.id
  WHERE sd.staff_id = p_staff_id;
END;
$$;


ALTER FUNCTION "public"."get_staff_departments"("p_staff_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_tenant_entitlements"("p_tenant_id" "uuid") RETURNS TABLE("feature_key" "text", "is_enabled" boolean, "limit_value" integer)
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN QUERY
  SELECT 
    COALESCE(tfo.feature_key, fc.key) AS feature_key,
    COALESCE(tfo.is_enabled, fc.default_enabled) AS is_enabled,
    COALESCE(tfo.limit_value, fc.default_limit) AS limit_value
  FROM feature_catalog fc
  LEFT JOIN tenant_feature_overrides tfo ON fc.key = tfo.feature_key AND tfo.tenant_id = p_tenant_id;
END;
$$;


ALTER FUNCTION "public"."get_tenant_entitlements"("p_tenant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_tenant_entitlements_v2"("p_tenant_id" "uuid") RETURNS TABLE("feature_key" "text", "is_enabled" boolean, "limit_value" integer)
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT feature_key, is_enabled, limit_value
  FROM tenant_feature_flags
  WHERE tenant_id = p_tenant_id;
$$;


ALTER FUNCTION "public"."get_tenant_entitlements_v2"("p_tenant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_user_organizations"("_user_id" "uuid") RETURNS TABLE("org_id" "uuid")
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN QUERY
  SELECT organization_id FROM org_users WHERE user_id = _user_id AND is_active = true;
END;
$$;


ALTER FUNCTION "public"."get_user_organizations"("_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."has_role"("_user_id" "uuid", "_role" "public"."app_role") RETURNS boolean
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = _user_id AND role = _role
  );
END;
$$;


ALTER FUNCTION "public"."has_role"("_user_id" "uuid", "_role" "public"."app_role") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."has_role_in_department"("p_user_id" "uuid", "p_role" "text", "p_department_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM user_roles ur
    JOIN staff s ON ur.user_id = s.profile_id
    WHERE ur.user_id = p_user_id 
      AND ur.role::TEXT = p_role 
      AND (ur.department_id = p_department_id OR s.department_id = p_department_id)
  );
END;
$$;


ALTER FUNCTION "public"."has_role_in_department"("p_user_id" "uuid", "p_role" "text", "p_department_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_pack_downloads"("pack_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  NULL;
END;
$$;


ALTER FUNCTION "public"."increment_pack_downloads"("pack_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_resource_download"("p_resource_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  UPDATE course_materials SET download_count = download_count + 1 WHERE id = p_resource_id;
END;
$$;


ALTER FUNCTION "public"."increment_resource_download"("p_resource_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_usage_counter"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer DEFAULT 1) RETURNS json
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO usage_counters (tenant_id, counter_key, counter_value, period_start)
  VALUES (p_tenant_id, p_counter_key, p_increment, CURRENT_DATE)
  ON CONFLICT (tenant_id, counter_key, period_start) 
  DO UPDATE SET counter_value = usage_counters.counter_value + p_increment;
  
  RETURN json_build_object('success', true);
END;
$$;


ALTER FUNCTION "public"."increment_usage_counter"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."initialize_communication_permissions"("p_tenant_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_roles app_role[] := ARRAY['owner', 'principal', 'admin', 'hod', 'teacher'];
  v_role app_role;
BEGIN
  FOREACH v_role IN ARRAY v_roles
  LOOP
    INSERT INTO communication_permissions (tenant_id, role, channel, can_send, can_broadcast)
    VALUES 
      (p_tenant_id, v_role, 'sms', true, v_role IN ('owner', 'principal', 'admin')),
      (p_tenant_id, v_role, 'email', true, v_role IN ('owner', 'principal', 'admin')),
      (p_tenant_id, v_role, 'whatsapp', true, v_role IN ('owner', 'principal', 'admin'))
    ON CONFLICT (tenant_id, role, channel) DO NOTHING;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."initialize_communication_permissions"("p_tenant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."initialize_tenant_for_group_signup"("p_org_name" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") RETURNS TABLE("tenant_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_org_id UUID;
  v_tenant_id UUID;
BEGIN
  -- Create organization
  INSERT INTO organizations (name) VALUES (p_org_name)
  RETURNING id INTO v_org_id;
  
  -- Create tenant
  INSERT INTO tenants (organization_id, name, country_code, currency, slug)
  VALUES (v_org_id, p_org_name, p_country_code, p_currency, lower(replace(p_org_name, ' ', '-')))
  RETURNING id INTO v_tenant_id;
  
  RETURN QUERY SELECT v_tenant_id;
END;
$$;


ALTER FUNCTION "public"."initialize_tenant_for_group_signup"("p_org_name" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."initialize_tenant_for_signup"("p_school_name" "text", "p_school_type" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") RETURNS TABLE("tenant_id" "uuid", "school_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_org_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
BEGIN
  -- Create organization
  INSERT INTO organizations (name) VALUES (p_school_name || ' Org')
  RETURNING id INTO v_org_id;
  
  -- Create tenant
  INSERT INTO tenants (organization_id, name, country_code, currency, slug)
  VALUES (v_org_id, p_school_name, p_country_code, p_currency, lower(replace(p_school_name, ' ', '-')))
  RETURNING id INTO v_tenant_id;
  
  -- Create school
  INSERT INTO schools (tenant_id, name, school_type)
  VALUES (v_tenant_id, p_school_name, p_school_type)
  RETURNING id INTO v_school_id;
  
  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;


ALTER FUNCTION "public"."initialize_tenant_for_signup"("p_school_name" "text", "p_school_type" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_email_whitelisted"("p_email" "text", "p_user_type" "text") RETURNS json
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_domain TEXT;
  v_whitelisted BOOLEAN := false;
BEGIN
  v_domain := split_part(p_email, '@', 2);
  
  -- Check domain whitelist
  SELECT EXISTS (
    SELECT 1 FROM email_whitelist WHERE email_pattern = v_domain AND is_active = true
  ) OR EXISTS (
    SELECT 1 FROM email_whitelist WHERE email_pattern = p_email AND is_active = true
  ) INTO v_whitelisted;
  
  RETURN json_build_object('whitelisted', v_whitelisted, 'domain', v_domain);
END;
$$;


ALTER FUNCTION "public"."is_email_whitelisted"("p_email" "text", "p_user_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_homeroom_teacher"("p_user_id" "uuid", "p_class_section_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'class_sections' AND column_name = 'homeroom_teacher_id'
  ) THEN
    RETURN EXISTS (SELECT 1 FROM class_sections cs WHERE cs.id = p_class_section_id AND cs.homeroom_teacher_id = p_user_id);
  END IF;
  RETURN false;
END;
$$;


ALTER FUNCTION "public"."is_homeroom_teacher"("p_user_id" "uuid", "p_class_section_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_network_admin"("p_network_id" "uuid", "p_user_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM network_users 
    WHERE network_id = p_network_id AND user_id = p_user_id AND role = 'admin' AND is_active = true
  );
END;
$$;


ALTER FUNCTION "public"."is_network_admin"("p_network_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_org_admin"("_org_id" "uuid", "_user_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM org_users 
    WHERE organization_id = _org_id AND user_id = _user_id AND role = 'org_admin' AND is_active = true
  );
END;
$$;


ALTER FUNCTION "public"."is_org_admin"("_org_id" "uuid", "_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_org_billing"("_org_id" "uuid", "_user_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM org_users 
    WHERE organization_id = _org_id AND user_id = _user_id AND role IN ('org_admin', 'org_billing') AND is_active = true
  );
END;
$$;


ALTER FUNCTION "public"."is_org_billing"("_org_id" "uuid", "_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_org_member"("_org_id" "uuid", "_user_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM org_users WHERE organization_id = _org_id AND user_id = _user_id AND is_active = true
  );
END;
$$;


ALTER FUNCTION "public"."is_org_member"("_org_id" "uuid", "_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_platform_admin"() RETURNS boolean
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM platform_admins WHERE user_id = auth.uid()
  );
$$;


ALTER FUNCTION "public"."is_platform_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."notify_hod_assignment"("p_assigned_by_name" "text", "p_department_id" "uuid", "p_department_name" "text", "p_new_hod_id" "uuid", "p_old_hod_id" "uuid", "p_school_id" "uuid", "p_tenant_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  -- Insert notification for new HOD
  INSERT INTO notifications (tenant_id, user_id, title, message, type)
  VALUES (
    p_tenant_id,
    p_new_hod_id,
    'HOD Assignment',
    format('You have been assigned as Head of Department for %s by %s', p_department_name, p_assigned_by_name),
    'info'
  );
  
  -- Insert notification for old HOD if exists
  IF p_old_hod_id IS NOT NULL THEN
    INSERT INTO notifications (tenant_id, user_id, title, message, type)
    VALUES (
      p_tenant_id,
      p_old_hod_id,
      'HOD Assignment Changed',
      format('You are no longer Head of Department for %s', p_department_name),
      'info'
    );
  END IF;
END;
$$;


ALTER FUNCTION "public"."notify_hod_assignment"("p_assigned_by_name" "text", "p_department_id" "uuid", "p_department_name" "text", "p_new_hod_id" "uuid", "p_old_hod_id" "uuid", "p_school_id" "uuid", "p_tenant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."record_payment_atomic"("p_invoice_id" "uuid", "p_amount" numeric, "p_payment_method" "text", "p_payment_reference" "text", "p_transaction_id" "text" DEFAULT NULL::"text", "p_phone_number" "text" DEFAULT NULL::"text", "p_idempotency_key" "text" DEFAULT NULL::"text", "p_tenant_id" "uuid" DEFAULT NULL::"uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_payment_id UUID;
  v_receipt_number TEXT;
  v_invoice RECORD;
  v_new_paid NUMERIC;
BEGIN
  -- Check idempotency
  IF p_idempotency_key IS NOT NULL THEN
    IF EXISTS (SELECT 1 FROM idempotency_keys WHERE key = p_idempotency_key) THEN
      RETURN json_build_object('success', false, 'error', 'Duplicate request');
    END IF;
    INSERT INTO idempotency_keys (key, request_path) VALUES (p_idempotency_key, 'record_payment_atomic');
  END IF;
  
  -- Get invoice
  SELECT * INTO v_invoice FROM invoices WHERE id = p_invoice_id;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Invoice not found');
  END IF;
  
  -- Generate receipt number
  v_receipt_number := 'RCP-' || to_char(now(), 'YYYYMMDD') || '-' || floor(random() * 10000)::TEXT;
  
  -- Create payment record
  INSERT INTO payments (tenant_id, invoice_id, amount, payment_method, reference_number, phone_number, status)
  VALUES (v_invoice.tenant_id, p_invoice_id, p_amount, p_payment_method, p_payment_reference, p_phone_number, 'completed')
  RETURNING id INTO v_payment_id;
  
  -- Update invoice
  v_new_paid := COALESCE(v_invoice.paid_amount, 0) + p_amount;
  UPDATE invoices SET 
    paid_amount = v_new_paid,
    status = CASE WHEN v_new_paid >= total_amount THEN 'paid' ELSE 'partial' END
  WHERE id = p_invoice_id;
  
  -- Create receipt
  INSERT INTO receipts (tenant_id, payment_id, receipt_number, amount, payment_method)
  VALUES (v_invoice.tenant_id, v_payment_id, v_receipt_number, p_amount, p_payment_method);
  
  RETURN json_build_object(
    'success', true,
    'payment_id', v_payment_id,
    'receipt_number', v_receipt_number
  );
END;
$$;


ALTER FUNCTION "public"."record_payment_atomic"("p_invoice_id" "uuid", "p_amount" numeric, "p_payment_method" "text", "p_payment_reference" "text", "p_transaction_id" "text", "p_phone_number" "text", "p_idempotency_key" "text", "p_tenant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."release_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  UPDATE import_locks 
  SET released_at = now()
  WHERE tenant_id = p_tenant_id 
    AND entity_type = p_entity_type 
    AND locked_by = p_user_id
    AND released_at IS NULL;
  RETURN FOUND;
END;
$$;


ALTER FUNCTION "public"."release_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."revoke_all_other_sessions"("p_current_session_id" "uuid", "p_user_id" "uuid") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE user_sessions SET revoked_at = now()
  WHERE user_id = p_user_id AND id != p_current_session_id AND revoked_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;


ALTER FUNCTION "public"."revoke_all_other_sessions"("p_current_session_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."revoke_user_session"("p_session_id" "uuid", "p_user_id" "uuid") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  UPDATE user_sessions SET revoked_at = now()
  WHERE id = p_session_id AND user_id = p_user_id AND revoked_at IS NULL;
  RETURN FOUND;
END;
$$;


ALTER FUNCTION "public"."revoke_user_session"("p_session_id" "uuid", "p_user_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."username_exists"("p_username" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'username_identities') THEN
    RETURN EXISTS (SELECT 1 FROM username_identities WHERE canonical_username = LOWER(p_username));
  END IF;
  RETURN false;
END;
$$;


ALTER FUNCTION "public"."username_exists"("p_username" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."validate_option_group_selections"("p_student_id" "uuid", "p_selections" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  IF p_selections IS NULL OR jsonb_array_length(p_selections) = 0 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'No selections provided');
  END IF;
  RETURN jsonb_build_object('valid', true);
END;
$$;


ALTER FUNCTION "public"."validate_option_group_selections"("p_student_id" "uuid", "p_selections" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."validate_username"("p_username" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $_$
DECLARE v_canonical TEXT;
BEGIN
  IF p_username IS NULL OR LENGTH(p_username) < 3 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Username must be at least 3 characters');
  END IF;
  IF LENGTH(p_username) > 30 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Username must be 30 characters or less');
  END IF;
  IF p_username !~ '^[a-zA-Z0-9._-]+$' THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Username can only contain letters, numbers, dots, underscores, and hyphens');
  END IF;
  v_canonical := LOWER(p_username);
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'username_identities') THEN
    IF EXISTS (SELECT 1 FROM username_identities WHERE canonical_username = v_canonical) THEN
      RETURN jsonb_build_object('valid', false, 'error', 'Username is already taken');
    END IF;
  END IF;
  RETURN jsonb_build_object('valid', true, 'canonical', v_canonical);
END;
$_$;


ALTER FUNCTION "public"."validate_username"("p_username" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."verify_invitation_and_setup"("p_email" "text", "p_temporary_password" "text", "p_new_password" "text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_invitation RECORD;
BEGIN
  -- Find pending invitation
  SELECT * INTO v_invitation FROM principal_invitations 
  WHERE email = p_email AND accepted_at IS NULL AND expires_at > now()
  LIMIT 1;
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Invalid or expired invitation');
  END IF;
  
  -- Mark invitation as accepted
  UPDATE principal_invitations SET accepted_at = now() WHERE id = v_invitation.id;
  
  RETURN json_build_object('success', true, 'invitation_id', v_invitation.id);
END;
$$;


ALTER FUNCTION "public"."verify_invitation_and_setup"("p_email" "text", "p_temporary_password" "text", "p_new_password" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."verify_receipt_uniqueness"("p_receipt_number" "text", "p_tenant_id" "uuid" DEFAULT NULL::"uuid") RETURNS boolean
    LANGUAGE "plpgsql" STABLE
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
BEGIN
  RETURN NOT EXISTS (SELECT 1 FROM receipts WHERE receipt_number = p_receipt_number);
END;
$$;


ALTER FUNCTION "public"."verify_receipt_uniqueness"("p_receipt_number" "text", "p_tenant_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."verify_student_pin"("p_admission_number" "text", "p_date_of_birth" "date", "p_pin" "text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public', 'pg_temp'
    AS $$
DECLARE
  v_student RECORD;
  v_pin_record RECORD;
BEGIN
  -- Find student
  SELECT s.*, p.full_name INTO v_student 
  FROM students s JOIN profiles p ON s.profile_id = p.id
  WHERE s.admission_number = p_admission_number AND s.date_of_birth = p_date_of_birth;
  
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'error', 'Student not found');
  END IF;
  
  -- Check PIN
  SELECT * INTO v_pin_record FROM student_pin_verification WHERE student_id = v_student.id;
  
  IF NOT FOUND OR v_pin_record.pin_hash != crypt(p_pin, v_pin_record.pin_hash) THEN
    -- Increment attempts
    UPDATE student_pin_verification SET attempts = attempts + 1 WHERE student_id = v_student.id;
    RETURN json_build_object('success', false, 'error', 'Invalid PIN');
  END IF;
  
  -- Success
  UPDATE student_pin_verification SET attempts = 0, last_verified_at = now() WHERE student_id = v_student.id;
  
  RETURN json_build_object(
    'success', true,
    'student_id', v_student.id,
    'full_name', v_student.full_name
  );
END;
$$;


ALTER FUNCTION "public"."verify_student_pin"("p_admission_number" "text", "p_date_of_birth" "date", "p_pin" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."academic_years" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "year_code" "text",
    "start_date" "date" NOT NULL,
    "end_date" "date" NOT NULL,
    "is_current" boolean DEFAULT false,
    "status" "text" DEFAULT 'active'::"text",
    "budget" numeric,
    "enrollment_target" integer,
    "configuration" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."academic_years" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."accessibility_preferences" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "high_contrast" boolean DEFAULT false,
    "large_text" boolean DEFAULT false,
    "reduce_motion" boolean DEFAULT false,
    "screen_reader_mode" boolean DEFAULT false,
    "keyboard_navigation" boolean DEFAULT false,
    "focus_indicators" boolean DEFAULT false,
    "dark_mode_style" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."accessibility_preferences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."activities" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "action" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "uuid",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."activities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."addon_catalog" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "price" numeric DEFAULT 0 NOT NULL,
    "unit" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."addon_catalog" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."admission_counters" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "format_id" "uuid",
    "year" integer NOT NULL,
    "level" "text",
    "last_number" integer DEFAULT 0
);


ALTER TABLE "public"."admission_counters" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."admission_number_formats" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "format_pattern" "text" NOT NULL,
    "level_prefix" "jsonb",
    "counter_start" integer DEFAULT 1,
    "counter_current" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."admission_number_formats" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."analytics_events" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "user_id" "uuid",
    "session_id" "text",
    "correlation_id" "text",
    "event_name" "text" NOT NULL,
    "event_properties" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."analytics_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."announcements" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "author_id" "uuid",
    "title" "text" NOT NULL,
    "content" "text",
    "priority" "text" DEFAULT 'normal'::"text",
    "target_audience" "text",
    "is_pinned" boolean DEFAULT false,
    "publish_at" timestamp with time zone,
    "expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."announcements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."api_keys" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "key_prefix" "text" NOT NULL,
    "key_hash" "text" NOT NULL,
    "permissions" "jsonb" DEFAULT '{}'::"jsonb",
    "rate_limit" integer,
    "expires_at" timestamp with time zone,
    "last_used_at" timestamp with time zone,
    "is_active" boolean DEFAULT true,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."api_keys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."assessment_coverage" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "department_id" "uuid" NOT NULL,
    "subject_code" "text" NOT NULL,
    "planned_assessments" integer DEFAULT 0,
    "completed_assessments" integer DEFAULT 0,
    "coverage_percentage" numeric,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."assessment_coverage" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."assessments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "class_section_id" "uuid" NOT NULL,
    "course_id" "uuid",
    "term_id" "uuid" NOT NULL,
    "created_by" "uuid",
    "name" "text" NOT NULL,
    "assessment_type" "text" NOT NULL,
    "description" "text",
    "date" "date",
    "total_marks" numeric DEFAULT 100,
    "passing_marks" numeric,
    "weight" numeric DEFAULT 1,
    "status" "public"."assessment_status" DEFAULT 'draft'::"public"."assessment_status",
    "workflow_status" "text",
    "instructions" "text",
    "duration_minutes" integer,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."assessments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."attendance_records" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "session_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "status" "text" NOT NULL,
    "check_in_time" timestamp with time zone,
    "check_out_time" timestamp with time zone,
    "late_minutes" integer,
    "notes" "text",
    "marked_by" "uuid",
    "verified" boolean DEFAULT false,
    "verified_by" "uuid",
    "verified_at" timestamp with time zone,
    "attendance_mode" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."attendance_records" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."attendance_sessions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "class_section_id" "uuid" NOT NULL,
    "course_id" "uuid",
    "tenant_id" "uuid",
    "school_id" "uuid",
    "date" "date" NOT NULL,
    "session_type" "text",
    "attendance_type" "text",
    "period_number" integer,
    "start_time" time without time zone,
    "end_time" time without time zone,
    "taken_by" "uuid",
    "created_by" "uuid",
    "submitted" boolean DEFAULT false,
    "submitted_at" timestamp with time zone,
    "location" "text",
    "notes" "text",
    "total_students" integer,
    "present_count" integer,
    "absent_count" integer,
    "late_count" integer,
    "excused_count" integer,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."attendance_sessions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."audit_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "action" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "uuid",
    "old_values" "jsonb",
    "new_values" "jsonb",
    "metadata" "jsonb",
    "ip_address" "text",
    "user_agent" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."audit_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."automation_workflows" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "trigger_type" "text" NOT NULL,
    "trigger_config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "conditions" "jsonb",
    "actions" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "is_active" boolean DEFAULT true,
    "execution_count" integer DEFAULT 0,
    "last_executed_at" timestamp with time zone,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."automation_workflows" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."backup_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "backup_type" "text" NOT NULL,
    "status" "text" NOT NULL,
    "file_path" "text",
    "file_size" bigint,
    "error_message" "text",
    "started_at" timestamp with time zone DEFAULT "now"(),
    "completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."backup_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."bank_accounts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text",
    "bank_name" "text" NOT NULL,
    "account_name" "text" NOT NULL,
    "account_number" "text" NOT NULL,
    "account_type" "text",
    "branch" "text",
    "swift_code" "text",
    "currency" "text" DEFAULT 'KES'::"text",
    "is_primary" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."bank_accounts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."bank_transactions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "bank_account_id" "uuid" NOT NULL,
    "transaction_type" "text" NOT NULL,
    "amount" numeric NOT NULL,
    "balance_after" numeric,
    "reference_number" "text",
    "description" "text",
    "transaction_date" "date" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."bank_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."bank_transfers" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "bank_account_id" "uuid",
    "payment_id" "uuid",
    "amount" numeric NOT NULL,
    "currency" "text" DEFAULT 'KES'::"text",
    "reference_number" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "notes" "text",
    "verified_by" "uuid",
    "verified_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."bank_transfers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."batch_operations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "operation_type" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "total_records" integer DEFAULT 0 NOT NULL,
    "processed_records" integer DEFAULT 0,
    "failed_records" integer DEFAULT 0,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "parameters" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "results" "jsonb",
    "error_log" "jsonb",
    "started_at" timestamp with time zone,
    "completed_at" timestamp with time zone,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."batch_operations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."billing_history" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "organization_id" "uuid",
    "event_type" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "uuid",
    "description" "text" NOT NULL,
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."billing_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."broadcast_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "organization_id" "uuid",
    "message_id" "text" NOT NULL,
    "template_id" "uuid",
    "broadcast_type" "text",
    "status" "text" NOT NULL,
    "recipient_count" integer DEFAULT 0,
    "message_preview" "text",
    "rejection_reason" "text",
    "sent_at" timestamp with time zone,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."broadcast_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."calendar_event_attendees" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "event_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "department_id" "uuid",
    "class_section_id" "uuid",
    "attendee_type" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."calendar_event_attendees" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."calendar_event_reminders" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "event_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "reminder_sent_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."calendar_event_reminders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."calendar_events" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "event_type" "text" NOT NULL,
    "start_date" timestamp with time zone NOT NULL,
    "end_date" timestamp with time zone NOT NULL,
    "all_day" boolean DEFAULT false,
    "location" "text",
    "meeting_url" "text",
    "meeting_platform" "text",
    "is_recurring" boolean DEFAULT false,
    "recurrence_rule" "text",
    "recurrence_end_date" timestamp with time zone,
    "organizer_id" "uuid",
    "class_section_id" "uuid",
    "color" "text",
    "is_public_holiday" boolean DEFAULT false,
    "country_code" "text",
    "registration_required" boolean DEFAULT false,
    "registration_deadline" timestamp with time zone,
    "max_attendees" integer,
    "attendee_count" integer DEFAULT 0,
    "reminder_enabled" boolean DEFAULT false,
    "reminder_hours_before" integer,
    "sync_to_calendar" boolean DEFAULT false,
    "timezone" "text" DEFAULT 'UTC'::"text",
    "cancelled" boolean DEFAULT false,
    "cancelled_at" timestamp with time zone,
    "cancellation_reason" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."calendar_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."certificate_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "template_type" "text" NOT NULL,
    "template_html" "text" NOT NULL,
    "page_size" "text" DEFAULT 'A4'::"text",
    "orientation" "text" DEFAULT 'landscape'::"text",
    "variables" "jsonb" DEFAULT '[]'::"jsonb",
    "is_default" boolean DEFAULT false,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."certificate_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."class_sections" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid" NOT NULL,
    "academic_year_id" "uuid",
    "name" "text" NOT NULL,
    "grade_level" "text",
    "stream" "text",
    "capacity" integer,
    "homeroom_teacher_id" "uuid",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."class_sections" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."clubs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "code" "text" NOT NULL,
    "description" "text",
    "category" "text",
    "patron_id" "uuid",
    "max_members" integer,
    "current_members" integer DEFAULT 0,
    "meeting_schedule" "text",
    "status" "text" DEFAULT 'active'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."clubs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."communication_permissions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "role" "public"."app_role" NOT NULL,
    "channel" "text" NOT NULL,
    "can_send" boolean DEFAULT false,
    "can_broadcast" boolean DEFAULT false,
    "requires_approval" boolean DEFAULT false,
    "daily_limit" integer,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."communication_permissions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."communication_quota_usage" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "channel" "text" NOT NULL,
    "usage_date" "date" NOT NULL,
    "count" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."communication_quota_usage" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."communication_recipients" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "communication_id" "uuid" NOT NULL,
    "recipient_type" "text" NOT NULL,
    "recipient_id" "uuid",
    "recipient_address" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "delivered_at" timestamp with time zone,
    "read_at" timestamp with time zone,
    "error_message" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."communication_recipients" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."communication_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "default_sender_name" "text",
    "default_sender_email" "text",
    "email_footer" "text",
    "sms_footer" "text",
    "whatsapp_footer" "text",
    "require_approval" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."communication_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."communication_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "template_type" "text" NOT NULL,
    "channel" "text" NOT NULL,
    "subject" "text",
    "body" "text" NOT NULL,
    "variables" "jsonb" DEFAULT '[]'::"jsonb",
    "is_system" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."communication_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."communications" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "sender_id" "uuid",
    "title" "text" NOT NULL,
    "content" "text",
    "type" "text",
    "channel" "text",
    "status" "text" DEFAULT 'draft'::"text",
    "scheduled_at" timestamp with time zone,
    "sent_at" timestamp with time zone,
    "recipient_count" integer,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."communications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."consents" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "consent_type" "text" NOT NULL,
    "is_granted" boolean DEFAULT false,
    "granted_at" timestamp with time zone,
    "revoked_at" timestamp with time zone,
    "ip_address" "text",
    "user_agent" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."consents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."contract_overrides" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "feature_key" "text" NOT NULL,
    "override_value" "jsonb",
    "reason" "text",
    "approved_by" "uuid",
    "effective_from" "date",
    "effective_until" "date",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."contract_overrides" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."country_calendar_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "country_code" "text" NOT NULL,
    "academic_year_start_month" integer DEFAULT 1,
    "academic_year_end_month" integer DEFAULT 12,
    "term_count" integer DEFAULT 3,
    "holidays" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."country_calendar_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."country_presets" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "country_code" "text" NOT NULL,
    "country_name" "text" NOT NULL,
    "currency" "text" NOT NULL,
    "timezone" "text",
    "date_format" "text",
    "phone_prefix" "text",
    "grading_system" "jsonb",
    "academic_structure" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "name" "text"
);


ALTER TABLE "public"."country_presets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."course_materials" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "course_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "material_type" "text" NOT NULL,
    "file_url" "text",
    "file_size" bigint,
    "mime_type" "text",
    "is_public" boolean DEFAULT false,
    "download_count" integer DEFAULT 0,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."course_materials" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."course_units" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "course_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "description" "text",
    "order_index" integer,
    "duration_hours" numeric,
    "learning_outcomes" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."course_units" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."courses" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "department_id" "uuid",
    "name" "text" NOT NULL,
    "code" "text",
    "description" "text",
    "credits" integer,
    "is_core" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."courses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."department_delegations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "department_id" "uuid" NOT NULL,
    "delegator_id" "uuid" NOT NULL,
    "delegate_id" "uuid" NOT NULL,
    "permissions" "public"."delegation_permission"[] DEFAULT '{}'::"public"."delegation_permission"[] NOT NULL,
    "start_date" "date" NOT NULL,
    "end_date" "date",
    "is_active" boolean DEFAULT true,
    "reason" "text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "revoked_at" timestamp with time zone,
    "revoked_by" "uuid"
);


ALTER TABLE "public"."department_delegations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."department_presets" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "code" "text" NOT NULL,
    "description" "text",
    "institution_level" "public"."institution_level",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."department_presets" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."departments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "name" "text" NOT NULL,
    "code" "text",
    "head_id" "uuid",
    "description" "text",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."departments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."deployments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "version" "text" NOT NULL,
    "environment" "text" NOT NULL,
    "status" "text" NOT NULL,
    "deployed_by" "text",
    "deployed_at" timestamp with time zone DEFAULT "now"(),
    "commit_hash" "text",
    "release_notes" "text",
    "rollback_version" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."deployments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."email_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "smtp_host" "text",
    "smtp_port" integer,
    "smtp_user" "text",
    "smtp_password" "text",
    "from_email" "text",
    "from_name" "text",
    "is_enabled" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."email_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."email_whitelist" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "email_pattern" "text" NOT NULL,
    "description" "text",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."email_whitelist" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."enrollment_history" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "class_section_id" "uuid",
    "academic_year_id" "uuid",
    "action" "text" NOT NULL,
    "previous_class_id" "uuid",
    "new_class_id" "uuid",
    "reason" "text",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "created_by" "uuid"
);


ALTER TABLE "public"."enrollment_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."enrollments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "class_section_id" "uuid" NOT NULL,
    "academic_year_id" "uuid",
    "tenant_id" "uuid" NOT NULL,
    "enrolled_at" timestamp with time zone DEFAULT "now"(),
    "status" "text" DEFAULT 'active'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."enrollments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."entitlement_denials" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "feature_key" "text" NOT NULL,
    "denied_reason" "text",
    "current_usage" integer,
    "limit_value" integer,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."entitlement_denials" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."error_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "user_id" "uuid",
    "error_type" "text" NOT NULL,
    "message" "text",
    "stack_trace" "text",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."error_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."exam_papers" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "assessment_id" "uuid",
    "name" "text" NOT NULL,
    "paper_type" "text",
    "duration_minutes" integer,
    "total_marks" numeric,
    "instructions" "text",
    "questions" "jsonb",
    "marking_scheme" "jsonb",
    "file_url" "text",
    "status" "text" DEFAULT 'draft'::"text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."exam_papers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expense_categories" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "description" "text",
    "parent_id" "uuid",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."expense_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."expenses" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "category_id" "uuid",
    "amount" numeric NOT NULL,
    "currency" "text" DEFAULT 'KES'::"text",
    "description" "text",
    "expense_date" "date" NOT NULL,
    "vendor" "text",
    "receipt_number" "text",
    "receipt_url" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "approved_by" "uuid",
    "approved_at" timestamp with time zone,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."expenses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."feature_catalog" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "category" "text",
    "feature_type" "public"."feature_type" DEFAULT 'capability'::"public"."feature_type",
    "default_enabled" boolean DEFAULT false,
    "default_limit" integer,
    "unit" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."feature_catalog" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."feature_flags" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "is_enabled" boolean DEFAULT false,
    "rollout_percentage" integer DEFAULT 0,
    "conditions" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."feature_flags" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."feature_levels" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "feature_key" "text" NOT NULL,
    "tier" "public"."plan_tier" NOT NULL,
    "is_enabled" boolean DEFAULT false,
    "limit_value" integer,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."feature_levels" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."fee_profiles" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "applies_to" "jsonb" DEFAULT '{}'::"jsonb",
    "fee_items" "jsonb" DEFAULT '[]'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."fee_profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."fee_structures" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "name" "text" NOT NULL,
    "description" "text",
    "amount" numeric NOT NULL,
    "fee_type" "text",
    "is_recurring" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."fee_structures" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."fee_types" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "description" "text",
    "category" "text",
    "is_recurring" boolean DEFAULT false,
    "is_mandatory" boolean DEFAULT true,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."fee_types" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."fee_waivers" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "fee_structure_id" "uuid",
    "waiver_type" "text" NOT NULL,
    "waiver_amount" numeric,
    "waiver_percentage" numeric,
    "reason" "text",
    "approved_by" "uuid",
    "approved_at" timestamp with time zone,
    "start_date" "date",
    "end_date" "date",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."fee_waivers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."grade_audits" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "grade_id" "uuid",
    "tenant_id" "uuid" NOT NULL,
    "action" "text" NOT NULL,
    "old_values" "jsonb",
    "new_values" "jsonb",
    "changed_by" "uuid",
    "reason" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."grade_audits" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."grade_distribution" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "assessment_id" "uuid",
    "class_section_id" "uuid",
    "term_id" "uuid",
    "distribution" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "statistics" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."grade_distribution" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."grade_scale_definitions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "scales" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "is_default" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."grade_scale_definitions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."grade_scale_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "grade_scale_id" "uuid",
    "min_score" numeric,
    "max_score" numeric,
    "grade_label" "text",
    "grade_points" numeric,
    "remarks" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."grade_scale_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."grades" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "assessment_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "score" numeric,
    "grade" "text",
    "remarks" "text",
    "verified" boolean DEFAULT false,
    "verified_by" "uuid",
    "verified_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."grades" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."grading_rubrics" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "criteria" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "max_score" numeric,
    "is_template" boolean DEFAULT false,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."grading_rubrics" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."grading_systems" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "type" "text" NOT NULL,
    "scales" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "passing_grade" "text",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."grading_systems" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."guardians" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "profile_id" "uuid",
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "email" "text",
    "phone" "text",
    "relationship" "text",
    "occupation" "text",
    "employer" "text",
    "address" "text",
    "is_primary" boolean DEFAULT false,
    "can_pickup" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."guardians" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hod_assignments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "department_id" "uuid" NOT NULL,
    "hod_id" "uuid" NOT NULL,
    "academic_year_id" "uuid",
    "start_date" "date" NOT NULL,
    "end_date" "date",
    "is_current" boolean DEFAULT true,
    "appointed_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."hod_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hostel_blocks" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "name" "text" NOT NULL,
    "code" "text",
    "gender" "text",
    "capacity" integer,
    "warden_id" "uuid",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."hostel_blocks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."hostel_rooms" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "block_id" "uuid" NOT NULL,
    "room_number" "text" NOT NULL,
    "floor" integer,
    "capacity" integer DEFAULT 1,
    "current_occupancy" integer DEFAULT 0,
    "room_type" "text",
    "amenities" "jsonb" DEFAULT '[]'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."hostel_rooms" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."households" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text",
    "primary_guardian_id" "uuid",
    "address" "text",
    "phone" "text",
    "email" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."households" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."idempotency_keys" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "key" "text" NOT NULL,
    "request_path" "text",
    "request_hash" "text",
    "response_status" integer,
    "response_body" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "expires_at" timestamp with time zone
);


ALTER TABLE "public"."idempotency_keys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."impersonation_sessions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "admin_id" "uuid" NOT NULL,
    "target_user_id" "uuid" NOT NULL,
    "tenant_id" "uuid",
    "reason" "text" NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"(),
    "ended_at" timestamp with time zone,
    "ip_address" "text",
    "is_active" boolean DEFAULT true
);


ALTER TABLE "public"."impersonation_sessions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."import_audit_log" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "import_type" "text" NOT NULL,
    "file_name" "text",
    "total_rows" integer,
    "successful_rows" integer,
    "failed_rows" integer,
    "errors" "jsonb" DEFAULT '[]'::"jsonb",
    "imported_by" "uuid",
    "started_at" timestamp with time zone DEFAULT "now"(),
    "completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."import_audit_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."import_history" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "entity_type" "text" NOT NULL,
    "file_name" "text",
    "file_size" bigint,
    "status" "text" DEFAULT 'pending'::"text",
    "total_records" integer,
    "processed_records" integer,
    "failed_records" integer,
    "error_details" "jsonb",
    "imported_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "completed_at" timestamp with time zone
);


ALTER TABLE "public"."import_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."import_idempotency_keys" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "key" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."import_idempotency_keys" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."import_locks" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "entity_type" "text" NOT NULL,
    "locked_by" "uuid",
    "locked_at" timestamp with time zone DEFAULT "now"(),
    "expires_at" timestamp with time zone
);


ALTER TABLE "public"."import_locks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."institutional_domains" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "organization_id" "uuid",
    "domain" "text" NOT NULL,
    "is_verified" boolean DEFAULT false,
    "verified_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."institutional_domains" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."integration_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "integration_type" "text" NOT NULL,
    "operation" "text" NOT NULL,
    "status" "text" NOT NULL,
    "request_data" "jsonb",
    "response_data" "jsonb",
    "error_message" "text",
    "duration_ms" integer,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."integration_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."integration_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "integration_type" "text" NOT NULL,
    "settings" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "is_enabled" boolean DEFAULT false,
    "last_sync_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."integration_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."invoice_items" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "invoice_id" "uuid" NOT NULL,
    "description" "text" NOT NULL,
    "quantity" integer DEFAULT 1,
    "unit_price" numeric NOT NULL,
    "total_price" numeric NOT NULL,
    "fee_structure_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."invoice_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."invoice_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "template_html" "text",
    "header_html" "text",
    "footer_html" "text",
    "styles" "text",
    "is_default" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."invoice_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."invoices" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "invoice_number" "text",
    "total_amount" numeric DEFAULT 0 NOT NULL,
    "paid_amount" numeric DEFAULT 0,
    "balance" numeric GENERATED ALWAYS AS (("total_amount" - "paid_amount")) STORED,
    "status" "public"."invoice_status" DEFAULT 'pending'::"public"."invoice_status",
    "due_date" "date",
    "notes" "text",
    "items" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."invoices" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."library_books" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "isbn" "text",
    "title" "text" NOT NULL,
    "authors" "text"[],
    "publisher" "text",
    "publication_year" integer,
    "category" "text",
    "subject" "text",
    "dewey_decimal" "text",
    "copies_total" integer DEFAULT 1,
    "copies_available" integer DEFAULT 1,
    "location" "text",
    "status" "text" DEFAULT 'available'::"text",
    "cover_url" "text",
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."library_books" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."library_checkouts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "book_id" "uuid" NOT NULL,
    "borrower_id" "uuid" NOT NULL,
    "borrower_type" "text" NOT NULL,
    "checkout_date" "date" NOT NULL,
    "due_date" "date" NOT NULL,
    "return_date" "date",
    "returned_by" "uuid",
    "fine_amount" numeric DEFAULT 0,
    "fine_paid" boolean DEFAULT false,
    "status" "text" DEFAULT 'checked_out'::"text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."library_checkouts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."library_transactions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "book_id" "uuid",
    "checkout_id" "uuid",
    "transaction_type" "text" NOT NULL,
    "description" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."library_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mean_score_cache" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid",
    "class_section_id" "uuid",
    "term_id" "uuid",
    "academic_year_id" "uuid",
    "mean_score" numeric,
    "computed_at" timestamp with time zone DEFAULT "now"(),
    "expires_at" timestamp with time zone
);


ALTER TABLE "public"."mean_score_cache" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."message_approvals" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "message_id" "uuid" NOT NULL,
    "approver_id" "uuid",
    "status" "text" DEFAULT 'pending'::"text",
    "comments" "text",
    "approved_at" timestamp with time zone,
    "rejected_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."message_approvals" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."message_channels" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "channel_type" "text" NOT NULL,
    "participants" "jsonb" DEFAULT '[]'::"jsonb",
    "is_group" boolean DEFAULT false,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."message_channels" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."message_deliveries" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "message_id" "uuid" NOT NULL,
    "recipient_id" "uuid" NOT NULL,
    "channel" "text" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "delivered_at" timestamp with time zone,
    "read_at" timestamp with time zone,
    "error_message" "text",
    "retry_count" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."message_deliveries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."message_opt_ins" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "channel" "text" NOT NULL,
    "is_opted_in" boolean DEFAULT true,
    "opted_out_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."message_opt_ins" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."messages" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "channel_id" "uuid",
    "sender_id" "uuid",
    "subject" "text",
    "body" "text" NOT NULL,
    "message_type" "text" DEFAULT 'text'::"text",
    "attachments" "jsonb" DEFAULT '[]'::"jsonb",
    "is_broadcast" boolean DEFAULT false,
    "parent_message_id" "uuid",
    "status" "text" DEFAULT 'sent'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."messages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mfa_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "is_required" boolean DEFAULT false,
    "required_for_roles" "public"."app_role"[] DEFAULT '{}'::"public"."app_role"[],
    "allowed_methods" "text"[] DEFAULT '{totp}'::"text"[],
    "grace_period_days" integer DEFAULT 7,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."mfa_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."mpesa_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "consumer_key" "text",
    "consumer_secret" "text",
    "shortcode" "text",
    "passkey" "text",
    "callback_url" "text",
    "is_sandbox" boolean DEFAULT true,
    "is_enabled" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."mpesa_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."network_users" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "network_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "text" DEFAULT 'member'::"text" NOT NULL,
    "is_active" boolean DEFAULT true,
    "joined_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."network_users" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."networks" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text",
    "description" "text",
    "logo_url" "text",
    "settings" "jsonb" DEFAULT '{}'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."networks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notification_preferences" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "email_notifications" boolean DEFAULT true,
    "sms_notifications" boolean DEFAULT false,
    "push_notifications" boolean DEFAULT true,
    "whatsapp_notifications" boolean DEFAULT false,
    "notification_frequency" "text" DEFAULT 'immediate'::"text",
    "quiet_hours_start" time without time zone,
    "quiet_hours_end" time without time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notification_preferences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notification_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "name" "text" NOT NULL,
    "template_type" "text" NOT NULL,
    "subject" "text",
    "body" "text" NOT NULL,
    "variables" "jsonb" DEFAULT '[]'::"jsonb",
    "is_system" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notification_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "title" "text" NOT NULL,
    "message" "text",
    "type" "text",
    "link" "text",
    "is_read" boolean DEFAULT false,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."offline_packs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "pack_type" "text" NOT NULL,
    "entity_ids" "uuid"[],
    "data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "version" integer DEFAULT 1,
    "expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."offline_packs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."offline_sync_queue" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "operation" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "uuid",
    "payload" "jsonb" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text",
    "attempts" integer DEFAULT 0,
    "last_attempt_at" timestamp with time zone,
    "synced_at" timestamp with time zone,
    "error_message" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."offline_sync_queue" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."onboarding_state" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "current_step" integer DEFAULT 1,
    "completed_steps" "jsonb" DEFAULT '[]'::"jsonb",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "user_id" "uuid",
    "persona" "text",
    "total_steps" integer DEFAULT 5,
    "skipped_steps" "jsonb" DEFAULT '[]'::"jsonb",
    "correlation_id" "uuid",
    "started_at" timestamp with time zone DEFAULT "now"(),
    "last_updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."onboarding_state" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."org_users" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "role" "public"."org_role" DEFAULT 'org_admin'::"public"."org_role" NOT NULL,
    "is_active" boolean DEFAULT true,
    "joined_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."org_users" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_billing_contacts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "email" "text" NOT NULL,
    "phone" "text",
    "is_primary" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."organization_billing_contacts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organization_institutions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "organization_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "is_headquarters" boolean DEFAULT false,
    "joined_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."organization_institutions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."organizations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text",
    "currency" "text" DEFAULT 'KES'::"text",
    "country_code" "text" DEFAULT 'KE'::"text",
    "settings" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."organizations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."otp_attempts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "identifier" "text" NOT NULL,
    "attempt_type" "text" NOT NULL,
    "ip_address" "text",
    "success" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."otp_attempts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."otp_codes" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "identifier" "text" NOT NULL,
    "code" "text" NOT NULL,
    "purpose" "text" NOT NULL,
    "verified" boolean DEFAULT false,
    "attempts" integer DEFAULT 0,
    "expires_at" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."otp_codes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."otp_verifications" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "identifier" "text" NOT NULL,
    "verification_type" "text" NOT NULL,
    "verified_at" timestamp with time zone,
    "expires_at" timestamp with time zone,
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."otp_verifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."parameter_catalog" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "key" "text" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "data_type" "text" DEFAULT 'integer'::"text" NOT NULL,
    "default_value" "jsonb",
    "min_value" numeric,
    "max_value" numeric,
    "unit" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."parameter_catalog" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."parent_student_links" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "parent_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "relationship" "text",
    "is_primary" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."parent_student_links" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."parent_verifications" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "parent_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "verification_code" "text",
    "verified_at" timestamp with time zone,
    "expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."parent_verifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."parents" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "profile_id" "uuid",
    "tenant_id" "uuid" NOT NULL,
    "occupation" "text",
    "employer" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."parents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_gateways" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "gateway_type" "text" NOT NULL,
    "name" "text" NOT NULL,
    "config" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "is_active" boolean DEFAULT false,
    "is_test_mode" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payment_gateways" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_reconciliation" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "payment_id" "uuid",
    "gateway_transaction_id" "text",
    "gateway_type" "text",
    "expected_amount" numeric,
    "actual_amount" numeric,
    "status" "text",
    "reconciled_at" timestamp with time zone,
    "discrepancy_notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payment_reconciliation" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_schedules" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "invoice_id" "uuid",
    "installment_number" integer,
    "amount" numeric NOT NULL,
    "due_date" "date" NOT NULL,
    "paid_amount" numeric DEFAULT 0,
    "status" "text" DEFAULT 'pending'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payment_schedules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_transactions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "payment_id" "uuid",
    "transaction_type" "text" NOT NULL,
    "amount" numeric NOT NULL,
    "currency" "text" DEFAULT 'KES'::"text",
    "gateway" "text",
    "gateway_transaction_id" "text",
    "status" "text" NOT NULL,
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payment_transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_webhooks" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "gateway" "text" NOT NULL,
    "event_type" "text" NOT NULL,
    "payload" "jsonb" NOT NULL,
    "processed" boolean DEFAULT false,
    "processed_at" timestamp with time zone,
    "error_message" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payment_webhooks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "invoice_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "amount" numeric NOT NULL,
    "method" "public"."payment_method_enum" DEFAULT 'cash'::"public"."payment_method_enum",
    "payment_reference" "text",
    "transaction_id" "text",
    "phone_number" "text",
    "receipt_number" "text",
    "idempotency_key" "text",
    "status" "public"."payment_status" DEFAULT 'pending'::"public"."payment_status",
    "paid_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."performance_metrics" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "metric_name" "text" NOT NULL,
    "metric_value" numeric,
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."performance_metrics" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."plan_builder_catalog" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "category" "text" NOT NULL,
    "feature_key" "text" NOT NULL,
    "feature_name" "text" NOT NULL,
    "description" "text",
    "base_price" numeric DEFAULT 0,
    "is_addon" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."plan_builder_catalog" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."plan_catalog" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "tier" "public"."plan_tier" NOT NULL,
    "description" "text",
    "base_price" numeric DEFAULT 0,
    "features" "jsonb" DEFAULT '{}'::"jsonb",
    "limits" "jsonb" DEFAULT '{}'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."plan_catalog" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."plan_definitions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "tier" "public"."plan_tier" NOT NULL,
    "description" "text",
    "base_price" numeric DEFAULT 0,
    "billing_cycle" "public"."billing_cycle" DEFAULT 'monthly'::"public"."billing_cycle",
    "features" "jsonb" DEFAULT '[]'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."plan_definitions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."plan_entitlements" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "plan_id" "uuid" NOT NULL,
    "feature_key" "text" NOT NULL,
    "is_enabled" boolean DEFAULT false,
    "limit_value" integer,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."plan_entitlements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."plan_features" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "plan_id" "uuid" NOT NULL,
    "feature_key" "text" NOT NULL,
    "feature_name" "text",
    "is_enabled" boolean DEFAULT true,
    "limit_value" integer,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."plan_features" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."plan_instances" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "plan_id" "uuid" NOT NULL,
    "status" "public"."subscription_status" DEFAULT 'active'::"public"."subscription_status",
    "started_at" timestamp with time zone DEFAULT "now"(),
    "ends_at" timestamp with time zone,
    "cancelled_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."plan_instances" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."plan_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "base_plan_id" "uuid",
    "customizations" "jsonb" DEFAULT '{}'::"jsonb",
    "is_template" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "description" "text",
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "tier" "text",
    "pricing" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "features" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "parameters" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "version" integer DEFAULT 1,
    "is_group_plan" boolean DEFAULT false,
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."plan_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."platform_admins" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."platform_admins" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."pricing_rules" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "rule_type" "public"."pricing_rule_type" NOT NULL,
    "conditions" "jsonb" DEFAULT '{}'::"jsonb",
    "discount_percentage" numeric,
    "discount_amount" numeric,
    "priority" integer DEFAULT 0,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."pricing_rules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."pricing_tiers" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "min_quantity" integer,
    "max_quantity" integer,
    "price_per_unit" numeric NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."pricing_tiers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."principal_invitations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "token" "text" NOT NULL,
    "invited_by" "uuid",
    "accepted_at" timestamp with time zone,
    "expires_at" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."principal_invitations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."principal_transfer_requests" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid" NOT NULL,
    "current_principal_id" "uuid" NOT NULL,
    "new_principal_id" "uuid",
    "new_principal_email" "text",
    "status" "public"."transfer_status" DEFAULT 'PENDING'::"public"."transfer_status",
    "reason" "text",
    "approved_by" "uuid",
    "approved_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."principal_transfer_requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "tenant_id" "uuid",
    "school_id" "uuid",
    "full_name" "text" NOT NULL,
    "email" "text",
    "phone" "text",
    "gender" "text",
    "avatar_url" "text",
    "date_of_birth" "date",
    "status" "text" DEFAULT 'active'::"text",
    "archived_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "onboarding_complete" boolean DEFAULT false,
    "address" "text",
    "must_change_password" boolean DEFAULT false
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."programs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "name" "text" NOT NULL,
    "code" "text",
    "description" "text",
    "program_type" "text",
    "duration_years" integer,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."programs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rate_limit_configs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "endpoint" "text" NOT NULL,
    "method" "text" DEFAULT 'GET'::"text",
    "max_requests" integer NOT NULL,
    "window_seconds" integer NOT NULL,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."rate_limit_configs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rate_limit_log" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "identifier" "text" NOT NULL,
    "endpoint" "text" NOT NULL,
    "request_count" integer DEFAULT 1,
    "window_start" timestamp with time zone NOT NULL,
    "blocked" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."rate_limit_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rate_limit_usage" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "identifier" "text" NOT NULL,
    "endpoint" "text" NOT NULL,
    "count" integer DEFAULT 0,
    "window_start" timestamp with time zone NOT NULL,
    "window_end" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."rate_limit_usage" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reauth_sessions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "session_token" "text" NOT NULL,
    "purpose" "text" NOT NULL,
    "verified" boolean DEFAULT false,
    "verified_at" timestamp with time zone,
    "expires_at" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."reauth_sessions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."receipt_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "template_html" "text",
    "is_default" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."receipt_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."receipts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "payment_id" "uuid" NOT NULL,
    "receipt_number" "text" NOT NULL,
    "amount" numeric NOT NULL,
    "payment_method" "text",
    "payer_name" "text",
    "payer_phone" "text",
    "description" "text",
    "notes" "text",
    "voided" boolean DEFAULT false,
    "voided_at" timestamp with time zone,
    "voided_by" "uuid",
    "void_reason" "text",
    "issued_by" "uuid",
    "issued_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."receipts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reminder_schedule" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "uuid" NOT NULL,
    "reminder_type" "text" NOT NULL,
    "scheduled_at" timestamp with time zone NOT NULL,
    "sent_at" timestamp with time zone,
    "status" "text" DEFAULT 'pending'::"text",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."reminder_schedule" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."report_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "report_type" "text" NOT NULL,
    "template_html" "text",
    "header_html" "text",
    "footer_html" "text",
    "styles" "text",
    "variables" "jsonb" DEFAULT '[]'::"jsonb",
    "is_default" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."report_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."role_descriptions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "role" "public"."app_role" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "responsibilities" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."role_descriptions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."role_permissions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "role" "public"."app_role" NOT NULL,
    "resource" "text" NOT NULL,
    "action" "text" NOT NULL,
    "conditions" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."role_permissions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."scholarships" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "scholarship_type" "text",
    "amount" numeric,
    "percentage" numeric,
    "eligibility_criteria" "jsonb",
    "max_recipients" integer,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."scholarships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."schools" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "type" "text" DEFAULT 'secondary'::"text",
    "address" "text",
    "phone" "text",
    "email" "text",
    "logo_url" "text",
    "settings" "jsonb" DEFAULT '{}'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."schools" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."security_audit_log" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "user_id" "uuid",
    "action" "text" NOT NULL,
    "resource_type" "text",
    "resource_id" "text",
    "ip_address" "text",
    "user_agent" "text",
    "location" "jsonb",
    "metadata" "jsonb",
    "risk_level" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."security_audit_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."security_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "password_min_length" integer DEFAULT 8,
    "password_require_uppercase" boolean DEFAULT true,
    "password_require_lowercase" boolean DEFAULT true,
    "password_require_numbers" boolean DEFAULT true,
    "password_require_symbols" boolean DEFAULT false,
    "session_timeout_minutes" integer DEFAULT 60,
    "max_login_attempts" integer DEFAULT 5,
    "lockout_duration_minutes" integer DEFAULT 30,
    "mfa_required" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."security_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."signup_intents" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "email" "text" NOT NULL,
    "phone" "text",
    "school_name" "text",
    "school_type" "text",
    "country_code" "text",
    "intent_type" "text",
    "metadata" "jsonb",
    "completed_at" timestamp with time zone,
    "expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."signup_intents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sms_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "provider" "text",
    "api_key" "text",
    "api_secret" "text",
    "sender_id" "text",
    "is_enabled" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."sms_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sso_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "provider" "text" NOT NULL,
    "client_id" "text",
    "client_secret" "text",
    "metadata_url" "text",
    "attribute_mapping" "jsonb",
    "is_enabled" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."sso_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."staff" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "profile_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "department_id" "uuid",
    "employee_number" "text",
    "employment_type" "text" DEFAULT 'full_time'::"text",
    "hire_date" "date",
    "job_title" "text",
    "status" "text" DEFAULT 'active'::"text",
    "qualifications" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."staff" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."staff_departments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "staff_id" "uuid" NOT NULL,
    "department_id" "uuid" NOT NULL,
    "is_primary" boolean DEFAULT false,
    "role_in_department" "text",
    "start_date" "date",
    "end_date" "date",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."staff_departments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."staff_documents" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "staff_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "document_type" "text" NOT NULL,
    "document_name" "text" NOT NULL,
    "file_url" "text" NOT NULL,
    "file_size" bigint,
    "expiry_date" "date",
    "verified" boolean DEFAULT false,
    "verified_by" "uuid",
    "verified_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."staff_documents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."staff_qualifications" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "staff_id" "uuid" NOT NULL,
    "qualification_type" "text" NOT NULL,
    "institution" "text",
    "qualification_name" "text" NOT NULL,
    "field_of_study" "text",
    "grade" "text",
    "start_date" "date",
    "end_date" "date",
    "certificate_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."staff_qualifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."stripe_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "publishable_key" "text",
    "secret_key" "text",
    "webhook_secret" "text",
    "is_test_mode" boolean DEFAULT true,
    "is_enabled" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."stripe_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."stripe_webhook_events" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "stripe_event_id" "text" NOT NULL,
    "event_type" "text" NOT NULL,
    "payload" "jsonb" NOT NULL,
    "processed" boolean DEFAULT false,
    "processed_at" timestamp with time zone,
    "error_message" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."stripe_webhook_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_attendance_summary" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "academic_year_id" "uuid",
    "total_days" integer DEFAULT 0,
    "present_days" integer DEFAULT 0,
    "absent_days" integer DEFAULT 0,
    "late_days" integer DEFAULT 0,
    "excused_days" integer DEFAULT 0,
    "attendance_percentage" numeric,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_attendance_summary" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_clubs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "club_id" "uuid" NOT NULL,
    "role" "text" DEFAULT 'member'::"text",
    "joined_at" timestamp with time zone DEFAULT "now"(),
    "left_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_clubs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_documents" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "document_type" "text" NOT NULL,
    "document_name" "text" NOT NULL,
    "file_url" "text" NOT NULL,
    "file_size" bigint,
    "verified" boolean DEFAULT false,
    "verified_by" "uuid",
    "verified_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_documents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_fees" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "fee_structure_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "amount" numeric NOT NULL,
    "discount_amount" numeric DEFAULT 0,
    "final_amount" numeric NOT NULL,
    "due_date" "date",
    "status" "text" DEFAULT 'pending'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_fees" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_guardians" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "guardian_id" "uuid" NOT NULL,
    "relationship" "text",
    "is_primary" boolean DEFAULT false,
    "is_emergency_contact" boolean DEFAULT false,
    "can_pickup" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_guardians" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_hostel" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "room_id" "uuid" NOT NULL,
    "academic_year_id" "uuid",
    "check_in_date" "date",
    "check_out_date" "date",
    "status" "text" DEFAULT 'active'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_hostel" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_pin_verification" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "pin_hash" "text" NOT NULL,
    "attempts" integer DEFAULT 0,
    "locked_until" timestamp with time zone,
    "last_verified_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_pin_verification" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_scholarships" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "scholarship_id" "uuid" NOT NULL,
    "academic_year_id" "uuid",
    "amount" numeric,
    "percentage" numeric,
    "status" "text" DEFAULT 'active'::"text",
    "awarded_at" timestamp with time zone DEFAULT "now"(),
    "revoked_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_scholarships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_transfers" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "from_school_id" "uuid",
    "to_school_id" "uuid",
    "transfer_type" "text" NOT NULL,
    "status" "public"."transfer_status" DEFAULT 'PENDING'::"public"."transfer_status",
    "reason" "text",
    "transfer_date" "date",
    "approved_by" "uuid",
    "approved_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_transfers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."student_transport" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "route_id" "uuid" NOT NULL,
    "pickup_point" "text",
    "dropoff_point" "text",
    "academic_year_id" "uuid",
    "status" "text" DEFAULT 'active'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_transport" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."students" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "profile_id" "uuid",
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "admission_number" "text" NOT NULL,
    "admission_date" "date",
    "class_section_id" "uuid",
    "status" "public"."student_status" DEFAULT 'active'::"public"."student_status",
    "guardian_name" "text",
    "guardian_phone" "text",
    "guardian_email" "text",
    "guardian_relationship" "text",
    "medical_info" "text",
    "emergency_contact" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."students" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscription_addons" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "subscription_id" "uuid" NOT NULL,
    "addon_key" "text" NOT NULL,
    "quantity" integer DEFAULT 1,
    "unit_price" numeric,
    "total_price" numeric,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subscription_addons" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscription_assignments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "subscription_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "assigned_at" timestamp with time zone DEFAULT "now"(),
    "unassigned_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subscription_assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscription_invoices" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "subscription_id" "uuid" NOT NULL,
    "organization_id" "uuid",
    "invoice_number" "text",
    "amount" numeric NOT NULL,
    "currency" "text" DEFAULT 'KES'::"text",
    "status" "text" DEFAULT 'pending'::"text",
    "due_date" "date",
    "paid_at" timestamp with time zone,
    "period_start" "date",
    "period_end" "date",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subscription_invoices" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscription_line_items" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "subscription_invoice_id" "uuid" NOT NULL,
    "description" "text" NOT NULL,
    "quantity" integer DEFAULT 1,
    "unit_price" numeric NOT NULL,
    "total_price" numeric NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subscription_line_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscription_payments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "subscription_invoice_id" "uuid" NOT NULL,
    "amount" numeric NOT NULL,
    "currency" "text" DEFAULT 'KES'::"text",
    "payment_method" "text",
    "transaction_id" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "paid_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subscription_payments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subscription_plans" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "code" "text",
    "description" "text",
    "tier" "public"."plan_tier" DEFAULT 'basic'::"public"."plan_tier" NOT NULL,
    "base_price" numeric DEFAULT 0 NOT NULL,
    "billing_cycle" "public"."billing_cycle" DEFAULT 'monthly'::"public"."billing_cycle",
    "features" "jsonb" DEFAULT '{}'::"jsonb",
    "limits" "jsonb" DEFAULT '{}'::"jsonb",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subscription_plans" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."supported_locales" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "code" "text" NOT NULL,
    "name" "text" NOT NULL,
    "native_name" "text",
    "direction" "text" DEFAULT 'ltr'::"text",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."supported_locales" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."system_health_metrics" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "metric_name" "text" NOT NULL,
    "metric_value" numeric,
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."system_health_metrics" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."system_metrics" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "metric_name" "text" NOT NULL,
    "metric_value" numeric,
    "metric_unit" "text",
    "tags" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."system_metrics" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."system_notifications" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "title" "text" NOT NULL,
    "message" "text",
    "type" "text",
    "target_audience" "text",
    "is_active" boolean DEFAULT true,
    "starts_at" timestamp with time zone,
    "ends_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."system_notifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."system_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "key" "text" NOT NULL,
    "value" "jsonb",
    "description" "text",
    "is_public" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."system_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tenant_addons" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "addon_key" "text" NOT NULL,
    "quantity" integer DEFAULT 1,
    "monthly_price" numeric,
    "is_active" boolean DEFAULT true,
    "activated_at" timestamp with time zone DEFAULT "now"(),
    "deactivated_at" timestamp with time zone
);


ALTER TABLE "public"."tenant_addons" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tenant_config" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "config_key" "text" NOT NULL,
    "config_value" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tenant_config" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tenant_feature_flags" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "feature_key" "text" NOT NULL,
    "is_enabled" boolean DEFAULT false,
    "limit_value" integer,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tenant_feature_flags" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tenant_feature_overrides" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "feature_key" "text" NOT NULL,
    "is_enabled" boolean,
    "limit_value" integer,
    "override_reason" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "expires_at" timestamp with time zone
);


ALTER TABLE "public"."tenant_feature_overrides" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tenant_plans" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "plan_id" "uuid" NOT NULL,
    "status" "public"."subscription_status" DEFAULT 'active'::"public"."subscription_status",
    "started_at" timestamp with time zone DEFAULT "now"(),
    "ends_at" timestamp with time zone,
    "custom_features" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tenant_plans" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tenant_subscription" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "plan_id" "uuid" NOT NULL,
    "status" "public"."subscription_status" DEFAULT 'active'::"public"."subscription_status",
    "billing_cycle" "public"."billing_cycle" DEFAULT 'monthly'::"public"."billing_cycle",
    "current_period_start" timestamp with time zone,
    "current_period_end" timestamp with time zone,
    "trial_ends_at" timestamp with time zone,
    "cancelled_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tenant_subscription" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tenants" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "organization_id" "uuid",
    "name" "text" NOT NULL,
    "slug" "text",
    "country_code" "text" DEFAULT 'KE'::"text",
    "currency" "text" DEFAULT 'KES'::"text",
    "tier" "public"."tenant_tier" DEFAULT 'free'::"public"."tenant_tier",
    "institution_level" "public"."institution_level" DEFAULT 'secondary'::"public"."institution_level",
    "is_active" boolean DEFAULT true,
    "settings" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tenants" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."terms" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "academic_year_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "start_date" "date" NOT NULL,
    "end_date" "date" NOT NULL,
    "is_current" boolean DEFAULT false,
    "term_number" integer,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."terms" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."timetable_slots" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "template_id" "uuid",
    "class_section_id" "uuid",
    "course_id" "uuid",
    "teacher_id" "uuid",
    "day_of_week" integer NOT NULL,
    "period_number" integer NOT NULL,
    "start_time" time without time zone NOT NULL,
    "end_time" time without time zone NOT NULL,
    "room" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."timetable_slots" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."timetable_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "name" "text" NOT NULL,
    "description" "text",
    "periods_per_day" integer,
    "days_per_week" integer DEFAULT 5,
    "template_data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."timetable_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."translations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "locale" "text" NOT NULL,
    "namespace" "text" NOT NULL,
    "key" "text" NOT NULL,
    "value" "text" NOT NULL,
    "is_custom" boolean DEFAULT false,
    "tenant_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."translations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."transport_routes" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "name" "text" NOT NULL,
    "code" "text",
    "start_point" "text",
    "end_point" "text",
    "stops" "jsonb" DEFAULT '[]'::"jsonb",
    "distance_km" numeric,
    "monthly_fee" numeric,
    "driver_name" "text",
    "driver_phone" "text",
    "vehicle_number" "text",
    "capacity" integer,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."transport_routes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."upgrade_requests" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "current_plan_id" "uuid",
    "requested_plan_id" "uuid" NOT NULL,
    "status" "public"."request_status" DEFAULT 'pending'::"public"."request_status",
    "requested_by" "uuid",
    "approved_by" "uuid",
    "approved_at" timestamp with time zone,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."upgrade_requests" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."usage_counters" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "counter_key" "text" NOT NULL,
    "counter_value" integer DEFAULT 0,
    "period_start" "date",
    "period_end" "date",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."usage_counters" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."usage_events" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "event_type" "text" NOT NULL,
    "resource_type" "text",
    "resource_id" "uuid",
    "quantity" integer DEFAULT 1,
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."usage_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."usage_snapshots_daily" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "snapshot_date" "date" NOT NULL,
    "metrics" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."usage_snapshots_daily" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_accessibility_preferences" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "high_contrast" boolean DEFAULT false,
    "large_text" boolean DEFAULT false,
    "reduce_motion" boolean DEFAULT false,
    "screen_reader_mode" boolean DEFAULT false,
    "keyboard_navigation" boolean DEFAULT false,
    "focus_indicators" boolean DEFAULT false,
    "dark_mode_style" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_accessibility_preferences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_identity" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "username" "text",
    "canonical_username" "text",
    "last_reauth_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_identity" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_locale_preferences" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "locale" "text" DEFAULT 'en'::"text",
    "timezone" "text" DEFAULT 'UTC'::"text",
    "date_format" "text",
    "time_format" "text",
    "number_format" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_locale_preferences" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_mfa" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "method" "text" NOT NULL,
    "secret" "text",
    "backup_codes" "text"[],
    "is_enabled" boolean DEFAULT false,
    "verified_at" timestamp with time zone,
    "last_used_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_mfa" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_roles" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "tenant_id" "uuid",
    "school_id" "uuid",
    "role" "public"."app_role" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_roles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_schools" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "school_id" "uuid" NOT NULL,
    "is_primary" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_schools" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_sessions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "tenant_id" "uuid",
    "device_info" "jsonb",
    "started_at" timestamp with time zone DEFAULT "now"(),
    "expires_at" timestamp with time zone NOT NULL,
    "last_activity_at" timestamp with time zone,
    "revoked_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_sessions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."username_identities" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "username" "text" NOT NULL,
    "canonical_username" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."username_identities" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."webhook_deliveries" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "webhook_endpoint_id" "uuid" NOT NULL,
    "event_type" "text" NOT NULL,
    "payload" "jsonb" NOT NULL,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "response_status" integer,
    "response_body" "text",
    "attempts" integer DEFAULT 0,
    "next_retry_at" timestamp with time zone,
    "delivered_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."webhook_deliveries" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."webhook_endpoints" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "url" "text" NOT NULL,
    "secret" "text",
    "events" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "is_active" boolean DEFAULT true,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."webhook_endpoints" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."webhook_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "endpoint_url" "text",
    "event_type" "text" NOT NULL,
    "payload" "jsonb",
    "response_status" integer,
    "response_body" "text",
    "success" boolean,
    "error_message" "text",
    "duration_ms" integer,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."webhook_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."whatsapp_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "phone_number_id" "text",
    "business_account_id" "text",
    "access_token" "text",
    "webhook_verify_token" "text",
    "is_enabled" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."whatsapp_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."workflow_executions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "workflow_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "trigger_data" "jsonb",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"(),
    "completed_at" timestamp with time zone,
    "error_message" "text",
    "execution_log" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."workflow_executions" OWNER TO "postgres";


ALTER TABLE ONLY "public"."academic_years"
    ADD CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."accessibility_preferences"
    ADD CONSTRAINT "accessibility_preferences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."accessibility_preferences"
    ADD CONSTRAINT "accessibility_preferences_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."addon_catalog"
    ADD CONSTRAINT "addon_catalog_key_key" UNIQUE ("key");



ALTER TABLE ONLY "public"."addon_catalog"
    ADD CONSTRAINT "addon_catalog_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."admission_counters"
    ADD CONSTRAINT "admission_counters_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."admission_number_formats"
    ADD CONSTRAINT "admission_number_formats_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."analytics_events"
    ADD CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."api_keys"
    ADD CONSTRAINT "api_keys_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."assessment_coverage"
    ADD CONSTRAINT "assessment_coverage_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."assessments"
    ADD CONSTRAINT "assessments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_session_id_student_id_key" UNIQUE ("session_id", "student_id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."automation_workflows"
    ADD CONSTRAINT "automation_workflows_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."backup_logs"
    ADD CONSTRAINT "backup_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bank_accounts"
    ADD CONSTRAINT "bank_accounts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bank_transactions"
    ADD CONSTRAINT "bank_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."bank_transfers"
    ADD CONSTRAINT "bank_transfers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."batch_operations"
    ADD CONSTRAINT "batch_operations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."billing_history"
    ADD CONSTRAINT "billing_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."broadcast_logs"
    ADD CONSTRAINT "broadcast_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."calendar_event_attendees"
    ADD CONSTRAINT "calendar_event_attendees_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."calendar_event_reminders"
    ADD CONSTRAINT "calendar_event_reminders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."certificate_templates"
    ADD CONSTRAINT "certificate_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."class_sections"
    ADD CONSTRAINT "class_sections_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."clubs"
    ADD CONSTRAINT "clubs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."communication_permissions"
    ADD CONSTRAINT "communication_permissions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."communication_permissions"
    ADD CONSTRAINT "communication_permissions_tenant_id_role_channel_key" UNIQUE ("tenant_id", "role", "channel");



ALTER TABLE ONLY "public"."communication_quota_usage"
    ADD CONSTRAINT "communication_quota_usage_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."communication_quota_usage"
    ADD CONSTRAINT "communication_quota_usage_tenant_id_user_id_channel_usage_d_key" UNIQUE ("tenant_id", "user_id", "channel", "usage_date");



ALTER TABLE ONLY "public"."communication_recipients"
    ADD CONSTRAINT "communication_recipients_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."communication_settings"
    ADD CONSTRAINT "communication_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."communication_settings"
    ADD CONSTRAINT "communication_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."communication_templates"
    ADD CONSTRAINT "communication_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."communications"
    ADD CONSTRAINT "communications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."consents"
    ADD CONSTRAINT "consents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."contract_overrides"
    ADD CONSTRAINT "contract_overrides_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."country_calendar_settings"
    ADD CONSTRAINT "country_calendar_settings_country_code_key" UNIQUE ("country_code");



ALTER TABLE ONLY "public"."country_calendar_settings"
    ADD CONSTRAINT "country_calendar_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."country_presets"
    ADD CONSTRAINT "country_presets_country_code_key" UNIQUE ("country_code");



ALTER TABLE ONLY "public"."country_presets"
    ADD CONSTRAINT "country_presets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."course_materials"
    ADD CONSTRAINT "course_materials_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."course_units"
    ADD CONSTRAINT "course_units_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "courses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."department_delegations"
    ADD CONSTRAINT "department_delegations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."department_presets"
    ADD CONSTRAINT "department_presets_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."departments"
    ADD CONSTRAINT "departments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."deployments"
    ADD CONSTRAINT "deployments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."email_settings"
    ADD CONSTRAINT "email_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."email_settings"
    ADD CONSTRAINT "email_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."email_whitelist"
    ADD CONSTRAINT "email_whitelist_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."enrollment_history"
    ADD CONSTRAINT "enrollment_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."entitlement_denials"
    ADD CONSTRAINT "entitlement_denials_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."error_logs"
    ADD CONSTRAINT "error_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."exam_papers"
    ADD CONSTRAINT "exam_papers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expense_categories"
    ADD CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "expenses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."feature_catalog"
    ADD CONSTRAINT "feature_catalog_key_key" UNIQUE ("key");



ALTER TABLE ONLY "public"."feature_catalog"
    ADD CONSTRAINT "feature_catalog_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."feature_flags"
    ADD CONSTRAINT "feature_flags_key_key" UNIQUE ("key");



ALTER TABLE ONLY "public"."feature_flags"
    ADD CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."feature_levels"
    ADD CONSTRAINT "feature_levels_feature_key_tier_key" UNIQUE ("feature_key", "tier");



ALTER TABLE ONLY "public"."feature_levels"
    ADD CONSTRAINT "feature_levels_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fee_profiles"
    ADD CONSTRAINT "fee_profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fee_structures"
    ADD CONSTRAINT "fee_structures_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fee_types"
    ADD CONSTRAINT "fee_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fee_waivers"
    ADD CONSTRAINT "fee_waivers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."grade_audits"
    ADD CONSTRAINT "grade_audits_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."grade_distribution"
    ADD CONSTRAINT "grade_distribution_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."grade_scale_definitions"
    ADD CONSTRAINT "grade_scale_definitions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."grade_scale_settings"
    ADD CONSTRAINT "grade_scale_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_assessment_id_student_id_key" UNIQUE ("assessment_id", "student_id");



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."grading_rubrics"
    ADD CONSTRAINT "grading_rubrics_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."grading_systems"
    ADD CONSTRAINT "grading_systems_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."guardians"
    ADD CONSTRAINT "guardians_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hod_assignments"
    ADD CONSTRAINT "hod_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hostel_blocks"
    ADD CONSTRAINT "hostel_blocks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."hostel_rooms"
    ADD CONSTRAINT "hostel_rooms_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."households"
    ADD CONSTRAINT "households_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."idempotency_keys"
    ADD CONSTRAINT "idempotency_keys_key_key" UNIQUE ("key");



ALTER TABLE ONLY "public"."idempotency_keys"
    ADD CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."impersonation_sessions"
    ADD CONSTRAINT "impersonation_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."import_audit_log"
    ADD CONSTRAINT "import_audit_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."import_history"
    ADD CONSTRAINT "import_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."import_idempotency_keys"
    ADD CONSTRAINT "import_idempotency_keys_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."import_idempotency_keys"
    ADD CONSTRAINT "import_idempotency_keys_tenant_id_key_entity_type_key" UNIQUE ("tenant_id", "key", "entity_type");



ALTER TABLE ONLY "public"."import_locks"
    ADD CONSTRAINT "import_locks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."import_locks"
    ADD CONSTRAINT "import_locks_tenant_id_entity_type_key" UNIQUE ("tenant_id", "entity_type");



ALTER TABLE ONLY "public"."institutional_domains"
    ADD CONSTRAINT "institutional_domains_domain_key" UNIQUE ("domain");



ALTER TABLE ONLY "public"."institutional_domains"
    ADD CONSTRAINT "institutional_domains_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."integration_logs"
    ADD CONSTRAINT "integration_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."integration_settings"
    ADD CONSTRAINT "integration_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."integration_settings"
    ADD CONSTRAINT "integration_settings_tenant_id_integration_type_key" UNIQUE ("tenant_id", "integration_type");



ALTER TABLE ONLY "public"."invoice_items"
    ADD CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invoice_templates"
    ADD CONSTRAINT "invoice_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "invoices_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_books"
    ADD CONSTRAINT "library_books_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_checkouts"
    ADD CONSTRAINT "library_checkouts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_transactions"
    ADD CONSTRAINT "library_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."mean_score_cache"
    ADD CONSTRAINT "mean_score_cache_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."message_approvals"
    ADD CONSTRAINT "message_approvals_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."message_channels"
    ADD CONSTRAINT "message_channels_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."message_deliveries"
    ADD CONSTRAINT "message_deliveries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."message_opt_ins"
    ADD CONSTRAINT "message_opt_ins_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."message_opt_ins"
    ADD CONSTRAINT "message_opt_ins_tenant_id_user_id_channel_key" UNIQUE ("tenant_id", "user_id", "channel");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."mfa_settings"
    ADD CONSTRAINT "mfa_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."mfa_settings"
    ADD CONSTRAINT "mfa_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."mpesa_settings"
    ADD CONSTRAINT "mpesa_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."mpesa_settings"
    ADD CONSTRAINT "mpesa_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."network_users"
    ADD CONSTRAINT "network_users_network_id_user_id_key" UNIQUE ("network_id", "user_id");



ALTER TABLE ONLY "public"."network_users"
    ADD CONSTRAINT "network_users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."networks"
    ADD CONSTRAINT "networks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."networks"
    ADD CONSTRAINT "networks_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "notification_preferences_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."notification_templates"
    ADD CONSTRAINT "notification_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."offline_packs"
    ADD CONSTRAINT "offline_packs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."offline_sync_queue"
    ADD CONSTRAINT "offline_sync_queue_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."onboarding_state"
    ADD CONSTRAINT "onboarding_state_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."onboarding_state"
    ADD CONSTRAINT "onboarding_state_user_id_persona_key" UNIQUE ("user_id", "persona");



ALTER TABLE ONLY "public"."org_users"
    ADD CONSTRAINT "org_users_organization_id_user_id_key" UNIQUE ("organization_id", "user_id");



ALTER TABLE ONLY "public"."org_users"
    ADD CONSTRAINT "org_users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organization_billing_contacts"
    ADD CONSTRAINT "organization_billing_contacts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organization_institutions"
    ADD CONSTRAINT "organization_institutions_organization_id_tenant_id_key" UNIQUE ("organization_id", "tenant_id");



ALTER TABLE ONLY "public"."organization_institutions"
    ADD CONSTRAINT "organization_institutions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organizations"
    ADD CONSTRAINT "organizations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."organizations"
    ADD CONSTRAINT "organizations_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."otp_attempts"
    ADD CONSTRAINT "otp_attempts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."otp_codes"
    ADD CONSTRAINT "otp_codes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."otp_verifications"
    ADD CONSTRAINT "otp_verifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parameter_catalog"
    ADD CONSTRAINT "parameter_catalog_key_key" UNIQUE ("key");



ALTER TABLE ONLY "public"."parameter_catalog"
    ADD CONSTRAINT "parameter_catalog_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parent_student_links"
    ADD CONSTRAINT "parent_student_links_parent_id_student_id_key" UNIQUE ("parent_id", "student_id");



ALTER TABLE ONLY "public"."parent_student_links"
    ADD CONSTRAINT "parent_student_links_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parent_verifications"
    ADD CONSTRAINT "parent_verifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parents"
    ADD CONSTRAINT "parents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_gateways"
    ADD CONSTRAINT "payment_gateways_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_reconciliation"
    ADD CONSTRAINT "payment_reconciliation_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_schedules"
    ADD CONSTRAINT "payment_schedules_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_transactions"
    ADD CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_webhooks"
    ADD CONSTRAINT "payment_webhooks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_idempotency_key_key" UNIQUE ("idempotency_key");



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."performance_metrics"
    ADD CONSTRAINT "performance_metrics_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plan_builder_catalog"
    ADD CONSTRAINT "plan_builder_catalog_feature_key_key" UNIQUE ("feature_key");



ALTER TABLE ONLY "public"."plan_builder_catalog"
    ADD CONSTRAINT "plan_builder_catalog_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plan_catalog"
    ADD CONSTRAINT "plan_catalog_code_key" UNIQUE ("code");



ALTER TABLE ONLY "public"."plan_catalog"
    ADD CONSTRAINT "plan_catalog_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plan_definitions"
    ADD CONSTRAINT "plan_definitions_code_key" UNIQUE ("code");



ALTER TABLE ONLY "public"."plan_definitions"
    ADD CONSTRAINT "plan_definitions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plan_entitlements"
    ADD CONSTRAINT "plan_entitlements_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plan_entitlements"
    ADD CONSTRAINT "plan_entitlements_plan_id_feature_key_key" UNIQUE ("plan_id", "feature_key");



ALTER TABLE ONLY "public"."plan_features"
    ADD CONSTRAINT "plan_features_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plan_instances"
    ADD CONSTRAINT "plan_instances_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."plan_templates"
    ADD CONSTRAINT "plan_templates_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."plan_templates"
    ADD CONSTRAINT "plan_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."platform_admins"
    ADD CONSTRAINT "platform_admins_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."platform_admins"
    ADD CONSTRAINT "platform_admins_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."pricing_rules"
    ADD CONSTRAINT "pricing_rules_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pricing_tiers"
    ADD CONSTRAINT "pricing_tiers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."principal_invitations"
    ADD CONSTRAINT "principal_invitations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."principal_invitations"
    ADD CONSTRAINT "principal_invitations_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."principal_transfer_requests"
    ADD CONSTRAINT "principal_transfer_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."programs"
    ADD CONSTRAINT "programs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rate_limit_configs"
    ADD CONSTRAINT "rate_limit_configs_endpoint_method_key" UNIQUE ("endpoint", "method");



ALTER TABLE ONLY "public"."rate_limit_configs"
    ADD CONSTRAINT "rate_limit_configs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rate_limit_log"
    ADD CONSTRAINT "rate_limit_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rate_limit_usage"
    ADD CONSTRAINT "rate_limit_usage_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reauth_sessions"
    ADD CONSTRAINT "reauth_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reauth_sessions"
    ADD CONSTRAINT "reauth_sessions_session_token_key" UNIQUE ("session_token");



ALTER TABLE ONLY "public"."receipt_templates"
    ADD CONSTRAINT "receipt_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."receipts"
    ADD CONSTRAINT "receipts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reminder_schedule"
    ADD CONSTRAINT "reminder_schedule_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."report_templates"
    ADD CONSTRAINT "report_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_descriptions"
    ADD CONSTRAINT "role_descriptions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_descriptions"
    ADD CONSTRAINT "role_descriptions_role_key" UNIQUE ("role");



ALTER TABLE ONLY "public"."role_permissions"
    ADD CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_permissions"
    ADD CONSTRAINT "role_permissions_role_resource_action_key" UNIQUE ("role", "resource", "action");



ALTER TABLE ONLY "public"."scholarships"
    ADD CONSTRAINT "scholarships_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."schools"
    ADD CONSTRAINT "schools_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."security_audit_log"
    ADD CONSTRAINT "security_audit_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."security_settings"
    ADD CONSTRAINT "security_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."security_settings"
    ADD CONSTRAINT "security_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."signup_intents"
    ADD CONSTRAINT "signup_intents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sms_settings"
    ADD CONSTRAINT "sms_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sms_settings"
    ADD CONSTRAINT "sms_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."sso_settings"
    ADD CONSTRAINT "sso_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sso_settings"
    ADD CONSTRAINT "sso_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."staff_departments"
    ADD CONSTRAINT "staff_departments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."staff_documents"
    ADD CONSTRAINT "staff_documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_profile_id_key" UNIQUE ("profile_id");



ALTER TABLE ONLY "public"."staff_qualifications"
    ADD CONSTRAINT "staff_qualifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."stripe_settings"
    ADD CONSTRAINT "stripe_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."stripe_settings"
    ADD CONSTRAINT "stripe_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."stripe_webhook_events"
    ADD CONSTRAINT "stripe_webhook_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."stripe_webhook_events"
    ADD CONSTRAINT "stripe_webhook_events_stripe_event_id_key" UNIQUE ("stripe_event_id");



ALTER TABLE ONLY "public"."student_attendance_summary"
    ADD CONSTRAINT "student_attendance_summary_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_clubs"
    ADD CONSTRAINT "student_clubs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_clubs"
    ADD CONSTRAINT "student_clubs_student_id_club_id_key" UNIQUE ("student_id", "club_id");



ALTER TABLE ONLY "public"."student_documents"
    ADD CONSTRAINT "student_documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_fees"
    ADD CONSTRAINT "student_fees_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_guardians"
    ADD CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_guardians"
    ADD CONSTRAINT "student_guardians_student_id_guardian_id_key" UNIQUE ("student_id", "guardian_id");



ALTER TABLE ONLY "public"."student_hostel"
    ADD CONSTRAINT "student_hostel_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_pin_verification"
    ADD CONSTRAINT "student_pin_verification_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_pin_verification"
    ADD CONSTRAINT "student_pin_verification_student_id_key" UNIQUE ("student_id");



ALTER TABLE ONLY "public"."student_scholarships"
    ADD CONSTRAINT "student_scholarships_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_transfers"
    ADD CONSTRAINT "student_transfers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "student_transport_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_tenant_id_admission_number_key" UNIQUE ("tenant_id", "admission_number");



ALTER TABLE ONLY "public"."subscription_addons"
    ADD CONSTRAINT "subscription_addons_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscription_assignments"
    ADD CONSTRAINT "subscription_assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscription_invoices"
    ADD CONSTRAINT "subscription_invoices_invoice_number_key" UNIQUE ("invoice_number");



ALTER TABLE ONLY "public"."subscription_invoices"
    ADD CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscription_line_items"
    ADD CONSTRAINT "subscription_line_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscription_payments"
    ADD CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subscription_plans"
    ADD CONSTRAINT "subscription_plans_code_key" UNIQUE ("code");



ALTER TABLE ONLY "public"."subscription_plans"
    ADD CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."supported_locales"
    ADD CONSTRAINT "supported_locales_code_key" UNIQUE ("code");



ALTER TABLE ONLY "public"."supported_locales"
    ADD CONSTRAINT "supported_locales_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_health_metrics"
    ADD CONSTRAINT "system_health_metrics_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_metrics"
    ADD CONSTRAINT "system_metrics_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_notifications"
    ADD CONSTRAINT "system_notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_settings"
    ADD CONSTRAINT "system_settings_key_key" UNIQUE ("key");



ALTER TABLE ONLY "public"."system_settings"
    ADD CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_addons"
    ADD CONSTRAINT "tenant_addons_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_addons"
    ADD CONSTRAINT "tenant_addons_tenant_id_addon_key_key" UNIQUE ("tenant_id", "addon_key");



ALTER TABLE ONLY "public"."tenant_config"
    ADD CONSTRAINT "tenant_config_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_config"
    ADD CONSTRAINT "tenant_config_tenant_id_config_key_key" UNIQUE ("tenant_id", "config_key");



ALTER TABLE ONLY "public"."tenant_feature_flags"
    ADD CONSTRAINT "tenant_feature_flags_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_feature_flags"
    ADD CONSTRAINT "tenant_feature_flags_tenant_id_feature_key_key" UNIQUE ("tenant_id", "feature_key");



ALTER TABLE ONLY "public"."tenant_feature_overrides"
    ADD CONSTRAINT "tenant_feature_overrides_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_feature_overrides"
    ADD CONSTRAINT "tenant_feature_overrides_tenant_id_feature_key_key" UNIQUE ("tenant_id", "feature_key");



ALTER TABLE ONLY "public"."tenant_plans"
    ADD CONSTRAINT "tenant_plans_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_plans"
    ADD CONSTRAINT "tenant_plans_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."tenant_subscription"
    ADD CONSTRAINT "tenant_subscription_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_subscription"
    ADD CONSTRAINT "tenant_subscription_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "tenants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "tenants_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."timetable_slots"
    ADD CONSTRAINT "timetable_slots_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."timetable_templates"
    ADD CONSTRAINT "timetable_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."translations"
    ADD CONSTRAINT "translations_locale_namespace_key_tenant_id_key" UNIQUE ("locale", "namespace", "key", "tenant_id");



ALTER TABLE ONLY "public"."translations"
    ADD CONSTRAINT "translations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."transport_routes"
    ADD CONSTRAINT "transport_routes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."upgrade_requests"
    ADD CONSTRAINT "upgrade_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."usage_counters"
    ADD CONSTRAINT "usage_counters_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."usage_counters"
    ADD CONSTRAINT "usage_counters_tenant_id_counter_key_period_start_key" UNIQUE ("tenant_id", "counter_key", "period_start");



ALTER TABLE ONLY "public"."usage_events"
    ADD CONSTRAINT "usage_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."usage_snapshots_daily"
    ADD CONSTRAINT "usage_snapshots_daily_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."usage_snapshots_daily"
    ADD CONSTRAINT "usage_snapshots_daily_tenant_id_snapshot_date_key" UNIQUE ("tenant_id", "snapshot_date");



ALTER TABLE ONLY "public"."user_accessibility_preferences"
    ADD CONSTRAINT "user_accessibility_preferences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_accessibility_preferences"
    ADD CONSTRAINT "user_accessibility_preferences_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."user_identity"
    ADD CONSTRAINT "user_identity_canonical_username_key" UNIQUE ("canonical_username");



ALTER TABLE ONLY "public"."user_identity"
    ADD CONSTRAINT "user_identity_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_identity"
    ADD CONSTRAINT "user_identity_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."user_locale_preferences"
    ADD CONSTRAINT "user_locale_preferences_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_locale_preferences"
    ADD CONSTRAINT "user_locale_preferences_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."user_mfa"
    ADD CONSTRAINT "user_mfa_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_mfa"
    ADD CONSTRAINT "user_mfa_user_id_method_key" UNIQUE ("user_id", "method");



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_user_id_tenant_id_school_id_role_key" UNIQUE ("user_id", "tenant_id", "school_id", "role");



ALTER TABLE ONLY "public"."user_schools"
    ADD CONSTRAINT "user_schools_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_schools"
    ADD CONSTRAINT "user_schools_user_id_school_id_key" UNIQUE ("user_id", "school_id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."username_identities"
    ADD CONSTRAINT "username_identities_canonical_username_key" UNIQUE ("canonical_username");



ALTER TABLE ONLY "public"."username_identities"
    ADD CONSTRAINT "username_identities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."username_identities"
    ADD CONSTRAINT "username_identities_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."webhook_deliveries"
    ADD CONSTRAINT "webhook_deliveries_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."webhook_endpoints"
    ADD CONSTRAINT "webhook_endpoints_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."webhook_logs"
    ADD CONSTRAINT "webhook_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."whatsapp_settings"
    ADD CONSTRAINT "whatsapp_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."whatsapp_settings"
    ADD CONSTRAINT "whatsapp_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."workflow_executions"
    ADD CONSTRAINT "workflow_executions_pkey" PRIMARY KEY ("id");



CREATE INDEX "idx_academic_years_school_id" ON "public"."academic_years" USING "btree" ("school_id");



CREATE INDEX "idx_academic_years_tenant_id" ON "public"."academic_years" USING "btree" ("tenant_id");



CREATE INDEX "idx_accessibility_preferences_user_id" ON "public"."accessibility_preferences" USING "btree" ("user_id");



CREATE INDEX "idx_activities_tenant_id" ON "public"."activities" USING "btree" ("tenant_id");



CREATE INDEX "idx_activities_user_id" ON "public"."activities" USING "btree" ("user_id");



CREATE INDEX "idx_admission_number_formats_tenant_id" ON "public"."admission_number_formats" USING "btree" ("tenant_id");



CREATE INDEX "idx_analytics_events_tenant_id" ON "public"."analytics_events" USING "btree" ("tenant_id");



CREATE INDEX "idx_analytics_events_user_id" ON "public"."analytics_events" USING "btree" ("user_id");



CREATE INDEX "idx_announcements_author_id" ON "public"."announcements" USING "btree" ("author_id");



CREATE INDEX "idx_announcements_school_id" ON "public"."announcements" USING "btree" ("school_id");



CREATE INDEX "idx_announcements_tenant_id" ON "public"."announcements" USING "btree" ("tenant_id");



CREATE INDEX "idx_api_keys_created_by" ON "public"."api_keys" USING "btree" ("created_by");



CREATE INDEX "idx_api_keys_tenant_id" ON "public"."api_keys" USING "btree" ("tenant_id");



CREATE INDEX "idx_assessment_coverage_department_id" ON "public"."assessment_coverage" USING "btree" ("department_id");



CREATE INDEX "idx_assessment_coverage_tenant_id" ON "public"."assessment_coverage" USING "btree" ("tenant_id");



CREATE INDEX "idx_assessment_coverage_term_id" ON "public"."assessment_coverage" USING "btree" ("term_id");



CREATE INDEX "idx_assessments_class_section_id" ON "public"."assessments" USING "btree" ("class_section_id");



CREATE INDEX "idx_assessments_course_id" ON "public"."assessments" USING "btree" ("course_id");



CREATE INDEX "idx_assessments_created_by" ON "public"."assessments" USING "btree" ("created_by");



CREATE INDEX "idx_assessments_term_id" ON "public"."assessments" USING "btree" ("term_id");



CREATE INDEX "idx_attendance_records_marked_by" ON "public"."attendance_records" USING "btree" ("marked_by");



CREATE INDEX "idx_attendance_records_student_id" ON "public"."attendance_records" USING "btree" ("student_id");



CREATE INDEX "idx_attendance_records_tenant_id" ON "public"."attendance_records" USING "btree" ("tenant_id");



CREATE INDEX "idx_attendance_records_verified_by" ON "public"."attendance_records" USING "btree" ("verified_by");



CREATE INDEX "idx_attendance_sessions_class_section_id" ON "public"."attendance_sessions" USING "btree" ("class_section_id");



CREATE INDEX "idx_attendance_sessions_course_id" ON "public"."attendance_sessions" USING "btree" ("course_id");



CREATE INDEX "idx_attendance_sessions_created_by" ON "public"."attendance_sessions" USING "btree" ("created_by");



CREATE INDEX "idx_attendance_sessions_school_id" ON "public"."attendance_sessions" USING "btree" ("school_id");



CREATE INDEX "idx_attendance_sessions_taken_by" ON "public"."attendance_sessions" USING "btree" ("taken_by");



CREATE INDEX "idx_attendance_sessions_tenant_id" ON "public"."attendance_sessions" USING "btree" ("tenant_id");



CREATE INDEX "idx_audit_logs_entity" ON "public"."audit_logs" USING "btree" ("entity_type", "entity_id");



CREATE INDEX "idx_audit_logs_tenant_id" ON "public"."audit_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_audit_logs_user_id" ON "public"."audit_logs" USING "btree" ("user_id");



CREATE INDEX "idx_automation_workflows_created_by" ON "public"."automation_workflows" USING "btree" ("created_by");



CREATE INDEX "idx_automation_workflows_tenant_id" ON "public"."automation_workflows" USING "btree" ("tenant_id");



CREATE INDEX "idx_backup_logs_tenant_id" ON "public"."backup_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_bank_accounts_tenant_id" ON "public"."bank_accounts" USING "btree" ("tenant_id");



CREATE INDEX "idx_bank_transactions_tenant_id" ON "public"."bank_transactions" USING "btree" ("tenant_id");



CREATE INDEX "idx_bank_transfers_tenant_id" ON "public"."bank_transfers" USING "btree" ("tenant_id");



CREATE INDEX "idx_batch_operations_created_by" ON "public"."batch_operations" USING "btree" ("created_by");



CREATE INDEX "idx_batch_operations_tenant_id" ON "public"."batch_operations" USING "btree" ("tenant_id");



CREATE INDEX "idx_billing_history_organization_id" ON "public"."billing_history" USING "btree" ("organization_id");



CREATE INDEX "idx_billing_history_tenant_id" ON "public"."billing_history" USING "btree" ("tenant_id");



CREATE INDEX "idx_broadcast_logs_created_by" ON "public"."broadcast_logs" USING "btree" ("created_by");



CREATE INDEX "idx_broadcast_logs_organization_id" ON "public"."broadcast_logs" USING "btree" ("organization_id");



CREATE INDEX "idx_broadcast_logs_tenant_id" ON "public"."broadcast_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_calendar_event_attendees_class_section_id" ON "public"."calendar_event_attendees" USING "btree" ("class_section_id");



CREATE INDEX "idx_calendar_event_attendees_department_id" ON "public"."calendar_event_attendees" USING "btree" ("department_id");



CREATE INDEX "idx_calendar_event_attendees_tenant_id" ON "public"."calendar_event_attendees" USING "btree" ("tenant_id");



CREATE INDEX "idx_calendar_event_attendees_user_id" ON "public"."calendar_event_attendees" USING "btree" ("user_id");



CREATE INDEX "idx_calendar_event_reminders_tenant_id" ON "public"."calendar_event_reminders" USING "btree" ("tenant_id");



CREATE INDEX "idx_calendar_event_reminders_user_id" ON "public"."calendar_event_reminders" USING "btree" ("user_id");



CREATE INDEX "idx_calendar_events_class_section_id" ON "public"."calendar_events" USING "btree" ("class_section_id");



CREATE INDEX "idx_calendar_events_created_by" ON "public"."calendar_events" USING "btree" ("created_by");



CREATE INDEX "idx_calendar_events_dates" ON "public"."calendar_events" USING "btree" ("start_date", "end_date");



CREATE INDEX "idx_calendar_events_tenant_id" ON "public"."calendar_events" USING "btree" ("tenant_id");



CREATE INDEX "idx_certificate_templates_created_by" ON "public"."certificate_templates" USING "btree" ("created_by");



CREATE INDEX "idx_certificate_templates_tenant_id" ON "public"."certificate_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_class_sections_academic_year_id" ON "public"."class_sections" USING "btree" ("academic_year_id");



CREATE INDEX "idx_class_sections_homeroom_teacher_id" ON "public"."class_sections" USING "btree" ("homeroom_teacher_id");



CREATE INDEX "idx_class_sections_school_id" ON "public"."class_sections" USING "btree" ("school_id");



CREATE INDEX "idx_class_sections_tenant_id" ON "public"."class_sections" USING "btree" ("tenant_id");



CREATE INDEX "idx_clubs_school_id" ON "public"."clubs" USING "btree" ("school_id");



CREATE INDEX "idx_clubs_tenant_id" ON "public"."clubs" USING "btree" ("tenant_id");



CREATE INDEX "idx_communication_permissions_tenant_id" ON "public"."communication_permissions" USING "btree" ("tenant_id");



CREATE INDEX "idx_communication_quota_usage_tenant_id" ON "public"."communication_quota_usage" USING "btree" ("tenant_id");



CREATE INDEX "idx_communication_quota_usage_user_id" ON "public"."communication_quota_usage" USING "btree" ("user_id");



CREATE INDEX "idx_communication_settings_tenant_id" ON "public"."communication_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_communication_templates_created_by" ON "public"."communication_templates" USING "btree" ("created_by");



CREATE INDEX "idx_communication_templates_tenant_id" ON "public"."communication_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_communications_school_id" ON "public"."communications" USING "btree" ("school_id");



CREATE INDEX "idx_communications_sender_id" ON "public"."communications" USING "btree" ("sender_id");



CREATE INDEX "idx_communications_tenant_id" ON "public"."communications" USING "btree" ("tenant_id");



CREATE INDEX "idx_consents_user_id" ON "public"."consents" USING "btree" ("user_id");



CREATE INDEX "idx_contract_overrides_tenant_id" ON "public"."contract_overrides" USING "btree" ("tenant_id");



CREATE INDEX "idx_course_materials_created_by" ON "public"."course_materials" USING "btree" ("created_by");



CREATE INDEX "idx_course_materials_tenant_id" ON "public"."course_materials" USING "btree" ("tenant_id");



CREATE INDEX "idx_course_units_tenant_id" ON "public"."course_units" USING "btree" ("tenant_id");



CREATE INDEX "idx_courses_department_id" ON "public"."courses" USING "btree" ("department_id");



CREATE INDEX "idx_courses_school_id" ON "public"."courses" USING "btree" ("school_id");



CREATE INDEX "idx_courses_tenant_id" ON "public"."courses" USING "btree" ("tenant_id");



CREATE INDEX "idx_department_delegations_department_id" ON "public"."department_delegations" USING "btree" ("department_id");



CREATE INDEX "idx_department_delegations_tenant_id" ON "public"."department_delegations" USING "btree" ("tenant_id");



CREATE INDEX "idx_departments_head_id" ON "public"."departments" USING "btree" ("head_id");



CREATE INDEX "idx_departments_school_id" ON "public"."departments" USING "btree" ("school_id");



CREATE INDEX "idx_departments_tenant_id" ON "public"."departments" USING "btree" ("tenant_id");



CREATE INDEX "idx_email_settings_tenant_id" ON "public"."email_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_email_whitelist_tenant_id" ON "public"."email_whitelist" USING "btree" ("tenant_id");



CREATE INDEX "idx_enrollment_history_academic_year_id" ON "public"."enrollment_history" USING "btree" ("academic_year_id");



CREATE INDEX "idx_enrollment_history_class_section_id" ON "public"."enrollment_history" USING "btree" ("class_section_id");



CREATE INDEX "idx_enrollment_history_created_by" ON "public"."enrollment_history" USING "btree" ("created_by");



CREATE INDEX "idx_enrollment_history_student_id" ON "public"."enrollment_history" USING "btree" ("student_id");



CREATE INDEX "idx_enrollment_history_tenant_id" ON "public"."enrollment_history" USING "btree" ("tenant_id");



CREATE INDEX "idx_enrollments_academic_year_id" ON "public"."enrollments" USING "btree" ("academic_year_id");



CREATE INDEX "idx_enrollments_class_section_id" ON "public"."enrollments" USING "btree" ("class_section_id");



CREATE INDEX "idx_enrollments_student_id" ON "public"."enrollments" USING "btree" ("student_id");



CREATE INDEX "idx_enrollments_tenant_id" ON "public"."enrollments" USING "btree" ("tenant_id");



CREATE INDEX "idx_entitlement_denials_tenant_id" ON "public"."entitlement_denials" USING "btree" ("tenant_id");



CREATE INDEX "idx_entitlement_denials_user_id" ON "public"."entitlement_denials" USING "btree" ("user_id");



CREATE INDEX "idx_error_logs_tenant_id" ON "public"."error_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_error_logs_user_id" ON "public"."error_logs" USING "btree" ("user_id");



CREATE INDEX "idx_exam_papers_created_by" ON "public"."exam_papers" USING "btree" ("created_by");



CREATE INDEX "idx_exam_papers_tenant_id" ON "public"."exam_papers" USING "btree" ("tenant_id");



CREATE INDEX "idx_expense_categories_parent_id" ON "public"."expense_categories" USING "btree" ("parent_id");



CREATE INDEX "idx_expense_categories_tenant_id" ON "public"."expense_categories" USING "btree" ("tenant_id");



CREATE INDEX "idx_expenses_created_by" ON "public"."expenses" USING "btree" ("created_by");



CREATE INDEX "idx_expenses_school_id" ON "public"."expenses" USING "btree" ("school_id");



CREATE INDEX "idx_expenses_tenant_id" ON "public"."expenses" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_profiles_tenant_id" ON "public"."fee_profiles" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_structures_school_id" ON "public"."fee_structures" USING "btree" ("school_id");



CREATE INDEX "idx_fee_structures_tenant_id" ON "public"."fee_structures" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_types_tenant_id" ON "public"."fee_types" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_waivers_student_id" ON "public"."fee_waivers" USING "btree" ("student_id");



CREATE INDEX "idx_fee_waivers_tenant_id" ON "public"."fee_waivers" USING "btree" ("tenant_id");



CREATE INDEX "idx_grade_audits_changed_by" ON "public"."grade_audits" USING "btree" ("changed_by");



CREATE INDEX "idx_grade_audits_grade_id" ON "public"."grade_audits" USING "btree" ("grade_id");



CREATE INDEX "idx_grade_audits_tenant_id" ON "public"."grade_audits" USING "btree" ("tenant_id");



CREATE INDEX "idx_grade_distribution_class_section_id" ON "public"."grade_distribution" USING "btree" ("class_section_id");



CREATE INDEX "idx_grade_distribution_tenant_id" ON "public"."grade_distribution" USING "btree" ("tenant_id");



CREATE INDEX "idx_grade_distribution_term_id" ON "public"."grade_distribution" USING "btree" ("term_id");



CREATE INDEX "idx_grade_scale_definitions_tenant_id" ON "public"."grade_scale_definitions" USING "btree" ("tenant_id");



CREATE INDEX "idx_grade_scale_settings_school_id" ON "public"."grade_scale_settings" USING "btree" ("school_id");



CREATE INDEX "idx_grade_scale_settings_tenant_id" ON "public"."grade_scale_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_grades_student_id" ON "public"."grades" USING "btree" ("student_id");



CREATE INDEX "idx_grades_tenant_id" ON "public"."grades" USING "btree" ("tenant_id");



CREATE INDEX "idx_grades_verified_by" ON "public"."grades" USING "btree" ("verified_by");



CREATE INDEX "idx_grading_rubrics_created_by" ON "public"."grading_rubrics" USING "btree" ("created_by");



CREATE INDEX "idx_grading_rubrics_tenant_id" ON "public"."grading_rubrics" USING "btree" ("tenant_id");



CREATE INDEX "idx_grading_systems_tenant_id" ON "public"."grading_systems" USING "btree" ("tenant_id");



CREATE INDEX "idx_guardians_profile_id" ON "public"."guardians" USING "btree" ("profile_id");



CREATE INDEX "idx_guardians_tenant_id" ON "public"."guardians" USING "btree" ("tenant_id");



CREATE INDEX "idx_hod_assignments_academic_year_id" ON "public"."hod_assignments" USING "btree" ("academic_year_id");



CREATE INDEX "idx_hod_assignments_department_id" ON "public"."hod_assignments" USING "btree" ("department_id");



CREATE INDEX "idx_hod_assignments_tenant_id" ON "public"."hod_assignments" USING "btree" ("tenant_id");



CREATE INDEX "idx_hostel_blocks_school_id" ON "public"."hostel_blocks" USING "btree" ("school_id");



CREATE INDEX "idx_hostel_blocks_tenant_id" ON "public"."hostel_blocks" USING "btree" ("tenant_id");



CREATE INDEX "idx_hostel_rooms_tenant_id" ON "public"."hostel_rooms" USING "btree" ("tenant_id");



CREATE INDEX "idx_households_tenant_id" ON "public"."households" USING "btree" ("tenant_id");



CREATE INDEX "idx_impersonation_sessions_tenant_id" ON "public"."impersonation_sessions" USING "btree" ("tenant_id");



CREATE INDEX "idx_import_audit_log_tenant_id" ON "public"."import_audit_log" USING "btree" ("tenant_id");



CREATE INDEX "idx_import_history_tenant_id" ON "public"."import_history" USING "btree" ("tenant_id");



CREATE INDEX "idx_import_idempotency_keys_tenant_id" ON "public"."import_idempotency_keys" USING "btree" ("tenant_id");



CREATE INDEX "idx_import_locks_locked_by" ON "public"."import_locks" USING "btree" ("locked_by");



CREATE INDEX "idx_import_locks_tenant_id" ON "public"."import_locks" USING "btree" ("tenant_id");



CREATE INDEX "idx_institutional_domains_organization_id" ON "public"."institutional_domains" USING "btree" ("organization_id");



CREATE INDEX "idx_institutional_domains_tenant_id" ON "public"."institutional_domains" USING "btree" ("tenant_id");



CREATE INDEX "idx_integration_logs_tenant_id" ON "public"."integration_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_integration_settings_tenant_id" ON "public"."integration_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_invoice_templates_tenant_id" ON "public"."invoice_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_invoices_status" ON "public"."invoices" USING "btree" ("status");



CREATE INDEX "idx_invoices_student_id" ON "public"."invoices" USING "btree" ("student_id");



CREATE INDEX "idx_invoices_tenant_id" ON "public"."invoices" USING "btree" ("tenant_id");



CREATE INDEX "idx_invoices_term_id" ON "public"."invoices" USING "btree" ("term_id");



CREATE INDEX "idx_library_books_school_id" ON "public"."library_books" USING "btree" ("school_id");



CREATE INDEX "idx_library_books_tenant_id" ON "public"."library_books" USING "btree" ("tenant_id");



CREATE INDEX "idx_library_checkouts_tenant_id" ON "public"."library_checkouts" USING "btree" ("tenant_id");



CREATE INDEX "idx_library_transactions_created_by" ON "public"."library_transactions" USING "btree" ("created_by");



CREATE INDEX "idx_library_transactions_tenant_id" ON "public"."library_transactions" USING "btree" ("tenant_id");



CREATE INDEX "idx_mean_score_cache_academic_year_id" ON "public"."mean_score_cache" USING "btree" ("academic_year_id");



CREATE INDEX "idx_mean_score_cache_class_section_id" ON "public"."mean_score_cache" USING "btree" ("class_section_id");



CREATE INDEX "idx_mean_score_cache_student_id" ON "public"."mean_score_cache" USING "btree" ("student_id");



CREATE INDEX "idx_mean_score_cache_tenant_id" ON "public"."mean_score_cache" USING "btree" ("tenant_id");



CREATE INDEX "idx_mean_score_cache_term_id" ON "public"."mean_score_cache" USING "btree" ("term_id");



CREATE INDEX "idx_message_channels_created_by" ON "public"."message_channels" USING "btree" ("created_by");



CREATE INDEX "idx_message_channels_tenant_id" ON "public"."message_channels" USING "btree" ("tenant_id");



CREATE INDEX "idx_message_opt_ins_tenant_id" ON "public"."message_opt_ins" USING "btree" ("tenant_id");



CREATE INDEX "idx_message_opt_ins_user_id" ON "public"."message_opt_ins" USING "btree" ("user_id");



CREATE INDEX "idx_messages_channel" ON "public"."messages" USING "btree" ("channel_id");



CREATE INDEX "idx_messages_tenant_id" ON "public"."messages" USING "btree" ("tenant_id");



CREATE INDEX "idx_mfa_settings_tenant_id" ON "public"."mfa_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_mpesa_settings_tenant_id" ON "public"."mpesa_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_network_users_user_id" ON "public"."network_users" USING "btree" ("user_id");



CREATE INDEX "idx_notification_preferences_user_id" ON "public"."notification_preferences" USING "btree" ("user_id");



CREATE INDEX "idx_notification_templates_tenant_id" ON "public"."notification_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_notifications_read" ON "public"."notifications" USING "btree" ("is_read");



CREATE INDEX "idx_notifications_tenant_id" ON "public"."notifications" USING "btree" ("tenant_id");



CREATE INDEX "idx_notifications_user_id" ON "public"."notifications" USING "btree" ("user_id");



CREATE INDEX "idx_offline_packs_tenant_id" ON "public"."offline_packs" USING "btree" ("tenant_id");



CREATE INDEX "idx_offline_packs_user_id" ON "public"."offline_packs" USING "btree" ("user_id");



CREATE INDEX "idx_offline_sync_queue_tenant_id" ON "public"."offline_sync_queue" USING "btree" ("tenant_id");



CREATE INDEX "idx_offline_sync_queue_user" ON "public"."offline_sync_queue" USING "btree" ("user_id", "status");



CREATE INDEX "idx_offline_sync_queue_user_id" ON "public"."offline_sync_queue" USING "btree" ("user_id");



CREATE INDEX "idx_onboarding_state_tenant_id" ON "public"."onboarding_state" USING "btree" ("tenant_id");



CREATE INDEX "idx_onboarding_state_user_id" ON "public"."onboarding_state" USING "btree" ("user_id");



CREATE INDEX "idx_org_users_organization_id" ON "public"."org_users" USING "btree" ("organization_id");



CREATE INDEX "idx_org_users_user_id" ON "public"."org_users" USING "btree" ("user_id");



CREATE INDEX "idx_organization_billing_contacts_organization_id" ON "public"."organization_billing_contacts" USING "btree" ("organization_id");



CREATE INDEX "idx_organization_institutions_organization_id" ON "public"."organization_institutions" USING "btree" ("organization_id");



CREATE INDEX "idx_organization_institutions_tenant_id" ON "public"."organization_institutions" USING "btree" ("tenant_id");



CREATE INDEX "idx_otp_codes_identifier" ON "public"."otp_codes" USING "btree" ("identifier");



CREATE INDEX "idx_parent_student_links_parent_id" ON "public"."parent_student_links" USING "btree" ("parent_id");



CREATE INDEX "idx_parent_student_links_student_id" ON "public"."parent_student_links" USING "btree" ("student_id");



CREATE INDEX "idx_parent_verifications_parent_id" ON "public"."parent_verifications" USING "btree" ("parent_id");



CREATE INDEX "idx_parent_verifications_student_id" ON "public"."parent_verifications" USING "btree" ("student_id");



CREATE INDEX "idx_parents_profile_id" ON "public"."parents" USING "btree" ("profile_id");



CREATE INDEX "idx_parents_tenant_id" ON "public"."parents" USING "btree" ("tenant_id");



CREATE INDEX "idx_payment_gateways_tenant_id" ON "public"."payment_gateways" USING "btree" ("tenant_id");



CREATE INDEX "idx_payment_reconciliation_tenant_id" ON "public"."payment_reconciliation" USING "btree" ("tenant_id");



CREATE INDEX "idx_payment_schedules_student_id" ON "public"."payment_schedules" USING "btree" ("student_id");



CREATE INDEX "idx_payment_schedules_tenant_id" ON "public"."payment_schedules" USING "btree" ("tenant_id");



CREATE INDEX "idx_payment_transactions_tenant_id" ON "public"."payment_transactions" USING "btree" ("tenant_id");



CREATE INDEX "idx_payment_webhooks_tenant_id" ON "public"."payment_webhooks" USING "btree" ("tenant_id");



CREATE INDEX "idx_payments_invoice" ON "public"."payments" USING "btree" ("invoice_id");



CREATE INDEX "idx_payments_tenant_id" ON "public"."payments" USING "btree" ("tenant_id");



CREATE INDEX "idx_performance_metrics_tenant_id" ON "public"."performance_metrics" USING "btree" ("tenant_id");



CREATE INDEX "idx_plan_instances_tenant_id" ON "public"."plan_instances" USING "btree" ("tenant_id");



CREATE INDEX "idx_plan_templates_is_group" ON "public"."plan_templates" USING "btree" ("is_group_plan");



CREATE INDEX "idx_plan_templates_status" ON "public"."plan_templates" USING "btree" ("status");



CREATE INDEX "idx_plan_templates_tier" ON "public"."plan_templates" USING "btree" ("tier");



CREATE INDEX "idx_platform_admins_user_id" ON "public"."platform_admins" USING "btree" ("user_id");



CREATE INDEX "idx_principal_invitations_school_id" ON "public"."principal_invitations" USING "btree" ("school_id");



CREATE INDEX "idx_principal_invitations_tenant_id" ON "public"."principal_invitations" USING "btree" ("tenant_id");



CREATE INDEX "idx_principal_transfer_requests_school_id" ON "public"."principal_transfer_requests" USING "btree" ("school_id");



CREATE INDEX "idx_principal_transfer_requests_tenant_id" ON "public"."principal_transfer_requests" USING "btree" ("tenant_id");



CREATE INDEX "idx_profiles_email" ON "public"."profiles" USING "btree" ("email");



CREATE INDEX "idx_profiles_id" ON "public"."profiles" USING "btree" ("id");



CREATE INDEX "idx_profiles_school_id" ON "public"."profiles" USING "btree" ("school_id");



CREATE INDEX "idx_profiles_tenant_id" ON "public"."profiles" USING "btree" ("tenant_id");



CREATE INDEX "idx_programs_school_id" ON "public"."programs" USING "btree" ("school_id");



CREATE INDEX "idx_programs_tenant_id" ON "public"."programs" USING "btree" ("tenant_id");



CREATE INDEX "idx_reauth_sessions_user_id" ON "public"."reauth_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_receipt_templates_tenant_id" ON "public"."receipt_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_receipts_payment" ON "public"."receipts" USING "btree" ("payment_id");



CREATE INDEX "idx_receipts_tenant_id" ON "public"."receipts" USING "btree" ("tenant_id");



CREATE INDEX "idx_reminder_schedule_tenant_id" ON "public"."reminder_schedule" USING "btree" ("tenant_id");



CREATE INDEX "idx_report_templates_tenant_id" ON "public"."report_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_scholarships_tenant_id" ON "public"."scholarships" USING "btree" ("tenant_id");



CREATE INDEX "idx_schools_tenant_id" ON "public"."schools" USING "btree" ("tenant_id");



CREATE INDEX "idx_security_audit_log_tenant_id" ON "public"."security_audit_log" USING "btree" ("tenant_id");



CREATE INDEX "idx_security_audit_log_user_id" ON "public"."security_audit_log" USING "btree" ("user_id");



CREATE INDEX "idx_security_settings_tenant_id" ON "public"."security_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_sms_settings_tenant_id" ON "public"."sms_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_sso_settings_tenant_id" ON "public"."sso_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_staff_department_id" ON "public"."staff" USING "btree" ("department_id");



CREATE INDEX "idx_staff_departments_department_id" ON "public"."staff_departments" USING "btree" ("department_id");



CREATE INDEX "idx_staff_documents_tenant_id" ON "public"."staff_documents" USING "btree" ("tenant_id");



CREATE INDEX "idx_staff_profile_id" ON "public"."staff" USING "btree" ("profile_id");



CREATE INDEX "idx_staff_school_id" ON "public"."staff" USING "btree" ("school_id");



CREATE INDEX "idx_staff_tenant_id" ON "public"."staff" USING "btree" ("tenant_id");



CREATE INDEX "idx_stripe_settings_tenant_id" ON "public"."stripe_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_stripe_webhook_events_tenant_id" ON "public"."stripe_webhook_events" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_attendance_summary_academic_year_id" ON "public"."student_attendance_summary" USING "btree" ("academic_year_id");



CREATE INDEX "idx_student_attendance_summary_student_id" ON "public"."student_attendance_summary" USING "btree" ("student_id");



CREATE INDEX "idx_student_attendance_summary_tenant_id" ON "public"."student_attendance_summary" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_attendance_summary_term_id" ON "public"."student_attendance_summary" USING "btree" ("term_id");



CREATE INDEX "idx_student_clubs_student_id" ON "public"."student_clubs" USING "btree" ("student_id");



CREATE INDEX "idx_student_documents_student_id" ON "public"."student_documents" USING "btree" ("student_id");



CREATE INDEX "idx_student_documents_tenant_id" ON "public"."student_documents" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_fees_student_id" ON "public"."student_fees" USING "btree" ("student_id");



CREATE INDEX "idx_student_fees_tenant_id" ON "public"."student_fees" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_fees_term_id" ON "public"."student_fees" USING "btree" ("term_id");



CREATE INDEX "idx_student_guardians_student_id" ON "public"."student_guardians" USING "btree" ("student_id");



CREATE INDEX "idx_student_hostel_academic_year_id" ON "public"."student_hostel" USING "btree" ("academic_year_id");



CREATE INDEX "idx_student_hostel_student_id" ON "public"."student_hostel" USING "btree" ("student_id");



CREATE INDEX "idx_student_hostel_tenant_id" ON "public"."student_hostel" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_pin_verification_student_id" ON "public"."student_pin_verification" USING "btree" ("student_id");



CREATE INDEX "idx_student_scholarships_academic_year_id" ON "public"."student_scholarships" USING "btree" ("academic_year_id");



CREATE INDEX "idx_student_scholarships_student_id" ON "public"."student_scholarships" USING "btree" ("student_id");



CREATE INDEX "idx_student_scholarships_tenant_id" ON "public"."student_scholarships" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_transfers_student_id" ON "public"."student_transfers" USING "btree" ("student_id");



CREATE INDEX "idx_student_transfers_tenant_id" ON "public"."student_transfers" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_transport_academic_year_id" ON "public"."student_transport" USING "btree" ("academic_year_id");



CREATE INDEX "idx_student_transport_student_id" ON "public"."student_transport" USING "btree" ("student_id");



CREATE INDEX "idx_student_transport_tenant_id" ON "public"."student_transport" USING "btree" ("tenant_id");



CREATE INDEX "idx_students_admission" ON "public"."students" USING "btree" ("admission_number");



CREATE INDEX "idx_students_class_section_id" ON "public"."students" USING "btree" ("class_section_id");



CREATE INDEX "idx_students_profile_id" ON "public"."students" USING "btree" ("profile_id");



CREATE INDEX "idx_students_school_id" ON "public"."students" USING "btree" ("school_id");



CREATE INDEX "idx_students_tenant_id" ON "public"."students" USING "btree" ("tenant_id");



CREATE INDEX "idx_subscription_assignments_school_id" ON "public"."subscription_assignments" USING "btree" ("school_id");



CREATE INDEX "idx_subscription_assignments_tenant_id" ON "public"."subscription_assignments" USING "btree" ("tenant_id");



CREATE INDEX "idx_subscription_invoices_organization_id" ON "public"."subscription_invoices" USING "btree" ("organization_id");



CREATE INDEX "idx_tenant_addons_tenant_id" ON "public"."tenant_addons" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_config_tenant_id" ON "public"."tenant_config" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_feature_flags_tenant_id" ON "public"."tenant_feature_flags" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_feature_overrides_created_by" ON "public"."tenant_feature_overrides" USING "btree" ("created_by");



CREATE INDEX "idx_tenant_feature_overrides_tenant_id" ON "public"."tenant_feature_overrides" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_plans_tenant_id" ON "public"."tenant_plans" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_subscription_tenant_id" ON "public"."tenant_subscription" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenants_organization_id" ON "public"."tenants" USING "btree" ("organization_id");



CREATE INDEX "idx_terms_academic_year_id" ON "public"."terms" USING "btree" ("academic_year_id");



CREATE INDEX "idx_terms_tenant_id" ON "public"."terms" USING "btree" ("tenant_id");



CREATE INDEX "idx_timetable_slots_class_section_id" ON "public"."timetable_slots" USING "btree" ("class_section_id");



CREATE INDEX "idx_timetable_slots_tenant_id" ON "public"."timetable_slots" USING "btree" ("tenant_id");



CREATE INDEX "idx_timetable_templates_school_id" ON "public"."timetable_templates" USING "btree" ("school_id");



CREATE INDEX "idx_timetable_templates_tenant_id" ON "public"."timetable_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_translations_tenant_id" ON "public"."translations" USING "btree" ("tenant_id");



CREATE INDEX "idx_transport_routes_school_id" ON "public"."transport_routes" USING "btree" ("school_id");



CREATE INDEX "idx_transport_routes_tenant_id" ON "public"."transport_routes" USING "btree" ("tenant_id");



CREATE INDEX "idx_upgrade_requests_tenant_id" ON "public"."upgrade_requests" USING "btree" ("tenant_id");



CREATE INDEX "idx_usage_counters_tenant_id" ON "public"."usage_counters" USING "btree" ("tenant_id");



CREATE INDEX "idx_usage_events_tenant_id" ON "public"."usage_events" USING "btree" ("tenant_id");



CREATE INDEX "idx_usage_events_user_id" ON "public"."usage_events" USING "btree" ("user_id");



CREATE INDEX "idx_usage_snapshots_daily_tenant_id" ON "public"."usage_snapshots_daily" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_accessibility_preferences_user_id" ON "public"."user_accessibility_preferences" USING "btree" ("user_id");



CREATE INDEX "idx_user_identity_user_id" ON "public"."user_identity" USING "btree" ("user_id");



CREATE INDEX "idx_user_locale_preferences_user_id" ON "public"."user_locale_preferences" USING "btree" ("user_id");



CREATE INDEX "idx_user_mfa_user_id" ON "public"."user_mfa" USING "btree" ("user_id");



CREATE INDEX "idx_user_roles_role" ON "public"."user_roles" USING "btree" ("role");



CREATE INDEX "idx_user_roles_school_id" ON "public"."user_roles" USING "btree" ("school_id");



CREATE INDEX "idx_user_roles_tenant_id" ON "public"."user_roles" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_roles_user_id" ON "public"."user_roles" USING "btree" ("user_id");



CREATE INDEX "idx_user_schools_school_id" ON "public"."user_schools" USING "btree" ("school_id");



CREATE INDEX "idx_user_schools_user_id" ON "public"."user_schools" USING "btree" ("user_id");



CREATE INDEX "idx_user_sessions_tenant_id" ON "public"."user_sessions" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_sessions_user_id" ON "public"."user_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_username_identities_user_id" ON "public"."username_identities" USING "btree" ("user_id");



CREATE INDEX "idx_webhook_endpoints_tenant_id" ON "public"."webhook_endpoints" USING "btree" ("tenant_id");



CREATE INDEX "idx_webhook_logs_tenant_id" ON "public"."webhook_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_webhooks_endpoint" ON "public"."webhook_deliveries" USING "btree" ("webhook_endpoint_id");



CREATE INDEX "idx_whatsapp_settings_tenant_id" ON "public"."whatsapp_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_workflow_executions_tenant_id" ON "public"."workflow_executions" USING "btree" ("tenant_id");



ALTER TABLE ONLY "public"."academic_years"
    ADD CONSTRAINT "academic_years_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."academic_years"
    ADD CONSTRAINT "academic_years_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "announcements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assessments"
    ADD CONSTRAINT "assessments_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assessments"
    ADD CONSTRAINT "assessments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id");



ALTER TABLE ONLY "public"."assessments"
    ADD CONSTRAINT "assessments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."assessments"
    ADD CONSTRAINT "assessments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_marked_by_fkey" FOREIGN KEY ("marked_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."attendance_sessions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "attendance_records_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_taken_by_fkey" FOREIGN KEY ("taken_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "attendance_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."class_sections"
    ADD CONSTRAINT "class_sections_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."class_sections"
    ADD CONSTRAINT "class_sections_homeroom_teacher_id_fkey" FOREIGN KEY ("homeroom_teacher_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."class_sections"
    ADD CONSTRAINT "class_sections_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."class_sections"
    ADD CONSTRAINT "class_sections_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."communications"
    ADD CONSTRAINT "communications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."communications"
    ADD CONSTRAINT "communications_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."communications"
    ADD CONSTRAINT "communications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "courses_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "courses_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "courses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."departments"
    ADD CONSTRAINT "departments_head_id_fkey" FOREIGN KEY ("head_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."departments"
    ADD CONSTRAINT "departments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."departments"
    ADD CONSTRAINT "departments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."error_logs"
    ADD CONSTRAINT "error_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."error_logs"
    ADD CONSTRAINT "error_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."fee_structures"
    ADD CONSTRAINT "fee_structures_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."fee_structures"
    ADD CONSTRAINT "fee_structures_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."academic_years"
    ADD CONSTRAINT "fk_academic_years_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."academic_years"
    ADD CONSTRAINT "fk_academic_years_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."accessibility_preferences"
    ADD CONSTRAINT "fk_accessibility_preferences_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "fk_activities_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "fk_activities_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."admission_number_formats"
    ADD CONSTRAINT "fk_admission_number_formats_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."analytics_events"
    ADD CONSTRAINT "fk_analytics_events_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."analytics_events"
    ADD CONSTRAINT "fk_analytics_events_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "fk_announcements_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."announcements"
    ADD CONSTRAINT "fk_announcements_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."api_keys"
    ADD CONSTRAINT "fk_api_keys_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."api_keys"
    ADD CONSTRAINT "fk_api_keys_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."assessment_coverage"
    ADD CONSTRAINT "fk_assessment_coverage_department_id" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."assessment_coverage"
    ADD CONSTRAINT "fk_assessment_coverage_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."assessment_coverage"
    ADD CONSTRAINT "fk_assessment_coverage_term_id" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."assessments"
    ADD CONSTRAINT "fk_assessments_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."assessments"
    ADD CONSTRAINT "fk_assessments_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."assessments"
    ADD CONSTRAINT "fk_assessments_term_id" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "fk_attendance_records_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."attendance_records"
    ADD CONSTRAINT "fk_attendance_records_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "fk_attendance_sessions_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "fk_attendance_sessions_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "fk_attendance_sessions_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."attendance_sessions"
    ADD CONSTRAINT "fk_attendance_sessions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "fk_audit_logs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."audit_logs"
    ADD CONSTRAINT "fk_audit_logs_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."automation_workflows"
    ADD CONSTRAINT "fk_automation_workflows_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."automation_workflows"
    ADD CONSTRAINT "fk_automation_workflows_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."backup_logs"
    ADD CONSTRAINT "fk_backup_logs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."bank_accounts"
    ADD CONSTRAINT "fk_bank_accounts_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."bank_transactions"
    ADD CONSTRAINT "fk_bank_transactions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."bank_transfers"
    ADD CONSTRAINT "fk_bank_transfers_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."batch_operations"
    ADD CONSTRAINT "fk_batch_operations_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."batch_operations"
    ADD CONSTRAINT "fk_batch_operations_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."billing_history"
    ADD CONSTRAINT "fk_billing_history_organization_id" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."billing_history"
    ADD CONSTRAINT "fk_billing_history_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."broadcast_logs"
    ADD CONSTRAINT "fk_broadcast_logs_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."broadcast_logs"
    ADD CONSTRAINT "fk_broadcast_logs_organization_id" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."broadcast_logs"
    ADD CONSTRAINT "fk_broadcast_logs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."calendar_event_attendees"
    ADD CONSTRAINT "fk_calendar_event_attendees_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."calendar_event_attendees"
    ADD CONSTRAINT "fk_calendar_event_attendees_department_id" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."calendar_event_attendees"
    ADD CONSTRAINT "fk_calendar_event_attendees_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."calendar_event_attendees"
    ADD CONSTRAINT "fk_calendar_event_attendees_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."calendar_event_reminders"
    ADD CONSTRAINT "fk_calendar_event_reminders_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."calendar_event_reminders"
    ADD CONSTRAINT "fk_calendar_event_reminders_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "fk_calendar_events_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "fk_calendar_events_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."calendar_events"
    ADD CONSTRAINT "fk_calendar_events_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."certificate_templates"
    ADD CONSTRAINT "fk_certificate_templates_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."certificate_templates"
    ADD CONSTRAINT "fk_certificate_templates_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."class_sections"
    ADD CONSTRAINT "fk_class_sections_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."class_sections"
    ADD CONSTRAINT "fk_class_sections_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."class_sections"
    ADD CONSTRAINT "fk_class_sections_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."clubs"
    ADD CONSTRAINT "fk_clubs_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."clubs"
    ADD CONSTRAINT "fk_clubs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."communication_permissions"
    ADD CONSTRAINT "fk_communication_permissions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."communication_quota_usage"
    ADD CONSTRAINT "fk_communication_quota_usage_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."communication_quota_usage"
    ADD CONSTRAINT "fk_communication_quota_usage_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."communication_settings"
    ADD CONSTRAINT "fk_communication_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."communication_templates"
    ADD CONSTRAINT "fk_communication_templates_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."communication_templates"
    ADD CONSTRAINT "fk_communication_templates_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."communications"
    ADD CONSTRAINT "fk_communications_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."communications"
    ADD CONSTRAINT "fk_communications_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."consents"
    ADD CONSTRAINT "fk_consents_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."contract_overrides"
    ADD CONSTRAINT "fk_contract_overrides_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."course_materials"
    ADD CONSTRAINT "fk_course_materials_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."course_materials"
    ADD CONSTRAINT "fk_course_materials_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."course_units"
    ADD CONSTRAINT "fk_course_units_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "fk_courses_department_id" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "fk_courses_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."courses"
    ADD CONSTRAINT "fk_courses_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."department_delegations"
    ADD CONSTRAINT "fk_department_delegations_department_id" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."department_delegations"
    ADD CONSTRAINT "fk_department_delegations_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."departments"
    ADD CONSTRAINT "fk_departments_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."departments"
    ADD CONSTRAINT "fk_departments_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."email_settings"
    ADD CONSTRAINT "fk_email_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."email_whitelist"
    ADD CONSTRAINT "fk_email_whitelist_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."enrollment_history"
    ADD CONSTRAINT "fk_enrollment_history_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."enrollment_history"
    ADD CONSTRAINT "fk_enrollment_history_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."enrollment_history"
    ADD CONSTRAINT "fk_enrollment_history_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."enrollment_history"
    ADD CONSTRAINT "fk_enrollment_history_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."enrollment_history"
    ADD CONSTRAINT "fk_enrollment_history_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "fk_enrollments_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "fk_enrollments_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "fk_enrollments_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."enrollments"
    ADD CONSTRAINT "fk_enrollments_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."entitlement_denials"
    ADD CONSTRAINT "fk_entitlement_denials_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."entitlement_denials"
    ADD CONSTRAINT "fk_entitlement_denials_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."error_logs"
    ADD CONSTRAINT "fk_error_logs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."error_logs"
    ADD CONSTRAINT "fk_error_logs_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."exam_papers"
    ADD CONSTRAINT "fk_exam_papers_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."exam_papers"
    ADD CONSTRAINT "fk_exam_papers_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."expense_categories"
    ADD CONSTRAINT "fk_expense_categories_parent_id" FOREIGN KEY ("parent_id") REFERENCES "public"."parents"("id");



ALTER TABLE ONLY "public"."expense_categories"
    ADD CONSTRAINT "fk_expense_categories_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "fk_expenses_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "fk_expenses_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."expenses"
    ADD CONSTRAINT "fk_expenses_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."fee_profiles"
    ADD CONSTRAINT "fk_fee_profiles_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."fee_structures"
    ADD CONSTRAINT "fk_fee_structures_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."fee_structures"
    ADD CONSTRAINT "fk_fee_structures_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."fee_types"
    ADD CONSTRAINT "fk_fee_types_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."fee_waivers"
    ADD CONSTRAINT "fk_fee_waivers_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."fee_waivers"
    ADD CONSTRAINT "fk_fee_waivers_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."grade_audits"
    ADD CONSTRAINT "fk_grade_audits_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."grade_distribution"
    ADD CONSTRAINT "fk_grade_distribution_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."grade_distribution"
    ADD CONSTRAINT "fk_grade_distribution_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."grade_distribution"
    ADD CONSTRAINT "fk_grade_distribution_term_id" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."grade_scale_definitions"
    ADD CONSTRAINT "fk_grade_scale_definitions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."grade_scale_settings"
    ADD CONSTRAINT "fk_grade_scale_settings_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."grade_scale_settings"
    ADD CONSTRAINT "fk_grade_scale_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "fk_grades_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "fk_grades_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."grading_rubrics"
    ADD CONSTRAINT "fk_grading_rubrics_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."grading_rubrics"
    ADD CONSTRAINT "fk_grading_rubrics_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."grading_systems"
    ADD CONSTRAINT "fk_grading_systems_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."guardians"
    ADD CONSTRAINT "fk_guardians_profile_id" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."guardians"
    ADD CONSTRAINT "fk_guardians_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."hod_assignments"
    ADD CONSTRAINT "fk_hod_assignments_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."hod_assignments"
    ADD CONSTRAINT "fk_hod_assignments_department_id" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."hod_assignments"
    ADD CONSTRAINT "fk_hod_assignments_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."hostel_blocks"
    ADD CONSTRAINT "fk_hostel_blocks_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."hostel_blocks"
    ADD CONSTRAINT "fk_hostel_blocks_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."hostel_rooms"
    ADD CONSTRAINT "fk_hostel_rooms_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."households"
    ADD CONSTRAINT "fk_households_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."impersonation_sessions"
    ADD CONSTRAINT "fk_impersonation_sessions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."import_audit_log"
    ADD CONSTRAINT "fk_import_audit_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."import_history"
    ADD CONSTRAINT "fk_import_history_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."import_idempotency_keys"
    ADD CONSTRAINT "fk_import_idempotency_keys_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."import_locks"
    ADD CONSTRAINT "fk_import_locks_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."institutional_domains"
    ADD CONSTRAINT "fk_institutional_domains_organization_id" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."institutional_domains"
    ADD CONSTRAINT "fk_institutional_domains_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."integration_logs"
    ADD CONSTRAINT "fk_integration_logs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."integration_settings"
    ADD CONSTRAINT "fk_integration_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."invoice_templates"
    ADD CONSTRAINT "fk_invoice_templates_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "fk_invoices_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "fk_invoices_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "fk_invoices_term_id" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."library_books"
    ADD CONSTRAINT "fk_library_books_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."library_books"
    ADD CONSTRAINT "fk_library_books_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."library_checkouts"
    ADD CONSTRAINT "fk_library_checkouts_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."library_transactions"
    ADD CONSTRAINT "fk_library_transactions_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."library_transactions"
    ADD CONSTRAINT "fk_library_transactions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."mean_score_cache"
    ADD CONSTRAINT "fk_mean_score_cache_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."mean_score_cache"
    ADD CONSTRAINT "fk_mean_score_cache_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."mean_score_cache"
    ADD CONSTRAINT "fk_mean_score_cache_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."mean_score_cache"
    ADD CONSTRAINT "fk_mean_score_cache_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."mean_score_cache"
    ADD CONSTRAINT "fk_mean_score_cache_term_id" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."message_channels"
    ADD CONSTRAINT "fk_message_channels_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."message_channels"
    ADD CONSTRAINT "fk_message_channels_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."message_opt_ins"
    ADD CONSTRAINT "fk_message_opt_ins_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."message_opt_ins"
    ADD CONSTRAINT "fk_message_opt_ins_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."messages"
    ADD CONSTRAINT "fk_messages_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."mfa_settings"
    ADD CONSTRAINT "fk_mfa_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."mpesa_settings"
    ADD CONSTRAINT "fk_mpesa_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."network_users"
    ADD CONSTRAINT "fk_network_users_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."notification_preferences"
    ADD CONSTRAINT "fk_notification_preferences_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."notification_templates"
    ADD CONSTRAINT "fk_notification_templates_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "fk_notifications_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "fk_notifications_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."offline_packs"
    ADD CONSTRAINT "fk_offline_packs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."offline_packs"
    ADD CONSTRAINT "fk_offline_packs_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."offline_sync_queue"
    ADD CONSTRAINT "fk_offline_sync_queue_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."offline_sync_queue"
    ADD CONSTRAINT "fk_offline_sync_queue_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."onboarding_state"
    ADD CONSTRAINT "fk_onboarding_state_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."org_users"
    ADD CONSTRAINT "fk_org_users_organization_id" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."org_users"
    ADD CONSTRAINT "fk_org_users_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."organization_billing_contacts"
    ADD CONSTRAINT "fk_organization_billing_contacts_organization_id" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."organization_institutions"
    ADD CONSTRAINT "fk_organization_institutions_organization_id" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."organization_institutions"
    ADD CONSTRAINT "fk_organization_institutions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."parent_student_links"
    ADD CONSTRAINT "fk_parent_student_links_parent_id" FOREIGN KEY ("parent_id") REFERENCES "public"."parents"("id");



ALTER TABLE ONLY "public"."parent_student_links"
    ADD CONSTRAINT "fk_parent_student_links_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."parent_verifications"
    ADD CONSTRAINT "fk_parent_verifications_parent_id" FOREIGN KEY ("parent_id") REFERENCES "public"."parents"("id");



ALTER TABLE ONLY "public"."parent_verifications"
    ADD CONSTRAINT "fk_parent_verifications_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."parents"
    ADD CONSTRAINT "fk_parents_profile_id" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."parents"
    ADD CONSTRAINT "fk_parents_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."payment_gateways"
    ADD CONSTRAINT "fk_payment_gateways_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."payment_reconciliation"
    ADD CONSTRAINT "fk_payment_reconciliation_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."payment_schedules"
    ADD CONSTRAINT "fk_payment_schedules_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."payment_schedules"
    ADD CONSTRAINT "fk_payment_schedules_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."payment_transactions"
    ADD CONSTRAINT "fk_payment_transactions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."payment_webhooks"
    ADD CONSTRAINT "fk_payment_webhooks_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "fk_payments_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."performance_metrics"
    ADD CONSTRAINT "fk_performance_metrics_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."plan_instances"
    ADD CONSTRAINT "fk_plan_instances_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."platform_admins"
    ADD CONSTRAINT "fk_platform_admins_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."principal_invitations"
    ADD CONSTRAINT "fk_principal_invitations_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."principal_invitations"
    ADD CONSTRAINT "fk_principal_invitations_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."principal_transfer_requests"
    ADD CONSTRAINT "fk_principal_transfer_requests_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."principal_transfer_requests"
    ADD CONSTRAINT "fk_principal_transfer_requests_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "fk_profiles_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "fk_profiles_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."programs"
    ADD CONSTRAINT "fk_programs_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."programs"
    ADD CONSTRAINT "fk_programs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."reauth_sessions"
    ADD CONSTRAINT "fk_reauth_sessions_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."receipt_templates"
    ADD CONSTRAINT "fk_receipt_templates_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."receipts"
    ADD CONSTRAINT "fk_receipts_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."reminder_schedule"
    ADD CONSTRAINT "fk_reminder_schedule_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."report_templates"
    ADD CONSTRAINT "fk_report_templates_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."scholarships"
    ADD CONSTRAINT "fk_scholarships_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."schools"
    ADD CONSTRAINT "fk_schools_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."security_audit_log"
    ADD CONSTRAINT "fk_security_audit_log_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."security_audit_log"
    ADD CONSTRAINT "fk_security_audit_log_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."security_settings"
    ADD CONSTRAINT "fk_security_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."sms_settings"
    ADD CONSTRAINT "fk_sms_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."sso_settings"
    ADD CONSTRAINT "fk_sso_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "fk_staff_department_id" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."staff_departments"
    ADD CONSTRAINT "fk_staff_departments_department_id" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."staff_documents"
    ADD CONSTRAINT "fk_staff_documents_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "fk_staff_profile_id" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "fk_staff_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "fk_staff_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."stripe_settings"
    ADD CONSTRAINT "fk_stripe_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."stripe_webhook_events"
    ADD CONSTRAINT "fk_stripe_webhook_events_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."student_attendance_summary"
    ADD CONSTRAINT "fk_student_attendance_summary_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."student_attendance_summary"
    ADD CONSTRAINT "fk_student_attendance_summary_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_attendance_summary"
    ADD CONSTRAINT "fk_student_attendance_summary_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."student_attendance_summary"
    ADD CONSTRAINT "fk_student_attendance_summary_term_id" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."student_clubs"
    ADD CONSTRAINT "fk_student_clubs_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_documents"
    ADD CONSTRAINT "fk_student_documents_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_documents"
    ADD CONSTRAINT "fk_student_documents_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."student_fees"
    ADD CONSTRAINT "fk_student_fees_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_fees"
    ADD CONSTRAINT "fk_student_fees_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."student_fees"
    ADD CONSTRAINT "fk_student_fees_term_id" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."student_guardians"
    ADD CONSTRAINT "fk_student_guardians_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_hostel"
    ADD CONSTRAINT "fk_student_hostel_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."student_hostel"
    ADD CONSTRAINT "fk_student_hostel_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_hostel"
    ADD CONSTRAINT "fk_student_hostel_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."student_pin_verification"
    ADD CONSTRAINT "fk_student_pin_verification_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_scholarships"
    ADD CONSTRAINT "fk_student_scholarships_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."student_scholarships"
    ADD CONSTRAINT "fk_student_scholarships_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_scholarships"
    ADD CONSTRAINT "fk_student_scholarships_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."student_transfers"
    ADD CONSTRAINT "fk_student_transfers_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_transfers"
    ADD CONSTRAINT "fk_student_transfers_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "fk_student_transport_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "fk_student_transport_student_id" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "fk_student_transport_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "fk_students_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "fk_students_profile_id" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "fk_students_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "fk_students_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."subscription_assignments"
    ADD CONSTRAINT "fk_subscription_assignments_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."subscription_assignments"
    ADD CONSTRAINT "fk_subscription_assignments_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."subscription_invoices"
    ADD CONSTRAINT "fk_subscription_invoices_organization_id" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."tenant_addons"
    ADD CONSTRAINT "fk_tenant_addons_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."tenant_config"
    ADD CONSTRAINT "fk_tenant_config_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."tenant_feature_flags"
    ADD CONSTRAINT "fk_tenant_feature_flags_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."tenant_feature_overrides"
    ADD CONSTRAINT "fk_tenant_feature_overrides_created_by" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."tenant_feature_overrides"
    ADD CONSTRAINT "fk_tenant_feature_overrides_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."tenant_plans"
    ADD CONSTRAINT "fk_tenant_plans_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."tenant_subscription"
    ADD CONSTRAINT "fk_tenant_subscription_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "fk_tenants_organization_id" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id");



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "fk_terms_academic_year_id" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "fk_terms_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."timetable_slots"
    ADD CONSTRAINT "fk_timetable_slots_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."timetable_slots"
    ADD CONSTRAINT "fk_timetable_slots_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."timetable_templates"
    ADD CONSTRAINT "fk_timetable_templates_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."timetable_templates"
    ADD CONSTRAINT "fk_timetable_templates_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."translations"
    ADD CONSTRAINT "fk_translations_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."transport_routes"
    ADD CONSTRAINT "fk_transport_routes_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."transport_routes"
    ADD CONSTRAINT "fk_transport_routes_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."upgrade_requests"
    ADD CONSTRAINT "fk_upgrade_requests_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."usage_counters"
    ADD CONSTRAINT "fk_usage_counters_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."usage_events"
    ADD CONSTRAINT "fk_usage_events_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."usage_events"
    ADD CONSTRAINT "fk_usage_events_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."usage_snapshots_daily"
    ADD CONSTRAINT "fk_usage_snapshots_daily_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."user_accessibility_preferences"
    ADD CONSTRAINT "fk_user_accessibility_preferences_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."user_identity"
    ADD CONSTRAINT "fk_user_identity_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."user_locale_preferences"
    ADD CONSTRAINT "fk_user_locale_preferences_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."user_mfa"
    ADD CONSTRAINT "fk_user_mfa_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "fk_user_roles_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "fk_user_roles_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "fk_user_roles_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."user_schools"
    ADD CONSTRAINT "fk_user_schools_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."user_schools"
    ADD CONSTRAINT "fk_user_schools_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "fk_user_sessions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "fk_user_sessions_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."username_identities"
    ADD CONSTRAINT "fk_username_identities_user_id" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."webhook_endpoints"
    ADD CONSTRAINT "fk_webhook_endpoints_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."webhook_logs"
    ADD CONSTRAINT "fk_webhook_logs_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."whatsapp_settings"
    ADD CONSTRAINT "fk_whatsapp_settings_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."workflow_executions"
    ADD CONSTRAINT "fk_workflow_executions_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."grade_audits"
    ADD CONSTRAINT "grade_audits_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."grade_audits"
    ADD CONSTRAINT "grade_audits_grade_id_fkey" FOREIGN KEY ("grade_id") REFERENCES "public"."grades"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."grade_audits"
    ADD CONSTRAINT "grade_audits_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."import_locks"
    ADD CONSTRAINT "import_locks_locked_by_fkey" FOREIGN KEY ("locked_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."import_locks"
    ADD CONSTRAINT "import_locks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "invoices_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "invoices_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."mpesa_settings"
    ADD CONSTRAINT "mpesa_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."onboarding_state"
    ADD CONSTRAINT "onboarding_state_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_student_links"
    ADD CONSTRAINT "parent_student_links_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."parents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_student_links"
    ADD CONSTRAINT "parent_student_links_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parents"
    ADD CONSTRAINT "parents_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parents"
    ADD CONSTRAINT "parents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."performance_metrics"
    ADD CONSTRAINT "performance_metrics_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."platform_admins"
    ADD CONSTRAINT "platform_admins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."schools"
    ADD CONSTRAINT "schools_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tenant_feature_flags"
    ADD CONSTRAINT "tenant_feature_flags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "tenants_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_identity"
    ADD CONSTRAINT "user_identity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE "public"."academic_years" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "academic_years_tenant_isolation" ON "public"."academic_years" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."accessibility_preferences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "accessibility_preferences_user_isolation" ON "public"."accessibility_preferences" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."activities" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "activities_tenant_isolation" ON "public"."activities" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."addon_catalog" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "addon_catalog_admin_all" ON "public"."addon_catalog" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "addon_catalog_auth_read" ON "public"."addon_catalog" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."admission_counters" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "admission_counters_admin_all" ON "public"."admission_counters" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "admission_counters_auth_read" ON "public"."admission_counters" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."admission_number_formats" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "admission_number_formats_tenant_isolation" ON "public"."admission_number_formats" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."analytics_events" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "analytics_events_insert" ON "public"."analytics_events" FOR INSERT TO "authenticated" WITH CHECK ((("user_id" = "auth"."uid"()) OR ("user_id" IS NULL)));



CREATE POLICY "analytics_events_select" ON "public"."analytics_events" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR ("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id"))));



CREATE POLICY "analytics_events_service_role" ON "public"."analytics_events" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."announcements" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "announcements_tenant_isolation" ON "public"."announcements" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."api_keys" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "api_keys_tenant_isolation" ON "public"."api_keys" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."assessment_coverage" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "assessment_coverage_tenant_isolation" ON "public"."assessment_coverage" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."assessments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "assessments_admin_all" ON "public"."assessments" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "assessments_auth_read" ON "public"."assessments" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."attendance_records" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "attendance_records_tenant_isolation" ON "public"."attendance_records" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."attendance_sessions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "attendance_sessions_tenant_isolation" ON "public"."attendance_sessions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."audit_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "audit_logs_tenant_isolation" ON "public"."audit_logs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."automation_workflows" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "automation_workflows_tenant_isolation" ON "public"."automation_workflows" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."backup_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "backup_logs_tenant_isolation" ON "public"."backup_logs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."bank_accounts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "bank_accounts_tenant_isolation" ON "public"."bank_accounts" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."bank_transactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "bank_transactions_tenant_isolation" ON "public"."bank_transactions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."bank_transfers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "bank_transfers_tenant_isolation" ON "public"."bank_transfers" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."batch_operations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "batch_operations_isolation" ON "public"."batch_operations" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."billing_history" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "billing_history_tenant_isolation" ON "public"."billing_history" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."broadcast_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "broadcast_logs_tenant_isolation" ON "public"."broadcast_logs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."calendar_event_attendees" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "calendar_event_attendees_tenant_isolation" ON "public"."calendar_event_attendees" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."calendar_event_reminders" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "calendar_event_reminders_tenant_isolation" ON "public"."calendar_event_reminders" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."calendar_events" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "calendar_events_tenant_isolation" ON "public"."calendar_events" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."certificate_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "certificate_templates_tenant_isolation" ON "public"."certificate_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."class_sections" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "class_sections_tenant_isolation" ON "public"."class_sections" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."clubs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "clubs_tenant_isolation" ON "public"."clubs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."communication_permissions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "communication_permissions_tenant_isolation" ON "public"."communication_permissions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."communication_quota_usage" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "communication_quota_usage_tenant_isolation" ON "public"."communication_quota_usage" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."communication_recipients" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "communication_recipients_admin_all" ON "public"."communication_recipients" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "communication_recipients_auth_read" ON "public"."communication_recipients" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."communication_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "communication_settings_tenant_isolation" ON "public"."communication_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."communication_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "communication_templates_tenant_isolation" ON "public"."communication_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."communications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "communications_tenant_isolation" ON "public"."communications" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."consents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "consents_user_isolation" ON "public"."consents" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."contract_overrides" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "contract_overrides_tenant_isolation" ON "public"."contract_overrides" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."country_calendar_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "country_calendar_settings_admin_all" ON "public"."country_calendar_settings" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "country_calendar_settings_auth_read" ON "public"."country_calendar_settings" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."country_presets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "country_presets_admin_all" ON "public"."country_presets" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "country_presets_auth_read" ON "public"."country_presets" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."course_materials" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "course_materials_tenant_isolation" ON "public"."course_materials" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."course_units" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "course_units_tenant_isolation" ON "public"."course_units" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."courses" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "courses_tenant_isolation" ON "public"."courses" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."department_delegations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "department_delegations_tenant_isolation" ON "public"."department_delegations" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."department_presets" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "department_presets_admin_all" ON "public"."department_presets" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "department_presets_auth_read" ON "public"."department_presets" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."departments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "departments_tenant_isolation" ON "public"."departments" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."deployments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "deployments_admin_all" ON "public"."deployments" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "deployments_platform_admin" ON "public"."deployments" USING ("public"."is_platform_admin"());



ALTER TABLE "public"."email_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "email_settings_tenant_isolation" ON "public"."email_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."email_whitelist" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "email_whitelist_tenant_isolation" ON "public"."email_whitelist" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."enrollment_history" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "enrollment_history_tenant_isolation" ON "public"."enrollment_history" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."enrollments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "enrollments_tenant_isolation" ON "public"."enrollments" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."entitlement_denials" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "entitlement_denials_tenant_isolation" ON "public"."entitlement_denials" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."error_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "error_logs_tenant_isolation" ON "public"."error_logs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."exam_papers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "exam_papers_tenant_isolation" ON "public"."exam_papers" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."expense_categories" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "expense_categories_tenant_isolation" ON "public"."expense_categories" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."expenses" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "expenses_tenant_isolation" ON "public"."expenses" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."feature_catalog" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "feature_catalog_admin_all" ON "public"."feature_catalog" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "feature_catalog_auth_read" ON "public"."feature_catalog" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."feature_flags" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "feature_flags_admin_all" ON "public"."feature_flags" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "feature_flags_auth_read" ON "public"."feature_flags" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."feature_levels" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "feature_levels_admin_all" ON "public"."feature_levels" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "feature_levels_auth_read" ON "public"."feature_levels" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."fee_profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "fee_profiles_tenant_isolation" ON "public"."fee_profiles" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."fee_structures" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "fee_structures_tenant_isolation" ON "public"."fee_structures" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."fee_types" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "fee_types_tenant_isolation" ON "public"."fee_types" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."fee_waivers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "fee_waivers_tenant_isolation" ON "public"."fee_waivers" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."grade_audits" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grade_audits_tenant_isolation" ON "public"."grade_audits" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."grade_distribution" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grade_distribution_tenant_isolation" ON "public"."grade_distribution" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."grade_scale_definitions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grade_scale_definitions_tenant_isolation" ON "public"."grade_scale_definitions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."grade_scale_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grade_scale_settings_tenant_isolation" ON "public"."grade_scale_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."grades" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grades_tenant_isolation" ON "public"."grades" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."grading_rubrics" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grading_rubrics_tenant_isolation" ON "public"."grading_rubrics" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."grading_systems" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grading_systems_tenant_isolation" ON "public"."grading_systems" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."guardians" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "guardians_tenant_isolation" ON "public"."guardians" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."hod_assignments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hod_assignments_tenant_isolation" ON "public"."hod_assignments" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."hostel_blocks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hostel_blocks_tenant_isolation" ON "public"."hostel_blocks" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."hostel_rooms" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "hostel_rooms_tenant_isolation" ON "public"."hostel_rooms" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."households" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "households_tenant_isolation" ON "public"."households" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."idempotency_keys" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "idempotency_keys_admin_all" ON "public"."idempotency_keys" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "idempotency_keys_auth_read" ON "public"."idempotency_keys" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."impersonation_sessions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "impersonation_sessions_tenant_isolation" ON "public"."impersonation_sessions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."import_audit_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_audit_log_isolation" ON "public"."import_audit_log" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."import_history" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_history_isolation" ON "public"."import_history" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."import_idempotency_keys" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_idempotency_keys_tenant_isolation" ON "public"."import_idempotency_keys" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."import_locks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_locks_tenant_isolation" ON "public"."import_locks" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."institutional_domains" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "institutional_domains_tenant_isolation" ON "public"."institutional_domains" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."integration_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "integration_logs_tenant_isolation" ON "public"."integration_logs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."integration_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "integration_settings_tenant_isolation" ON "public"."integration_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."invoice_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "invoice_items_admin_all" ON "public"."invoice_items" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "invoice_items_auth_read" ON "public"."invoice_items" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."invoice_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "invoice_templates_tenant_isolation" ON "public"."invoice_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."invoices" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "invoices_tenant_isolation" ON "public"."invoices" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."library_books" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_books_tenant_isolation" ON "public"."library_books" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."library_checkouts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_checkouts_tenant_isolation" ON "public"."library_checkouts" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."library_transactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_transactions_tenant_isolation" ON "public"."library_transactions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."mean_score_cache" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "mean_score_cache_tenant_isolation" ON "public"."mean_score_cache" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."message_approvals" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "message_approvals_admin_all" ON "public"."message_approvals" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "message_approvals_auth_read" ON "public"."message_approvals" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."message_channels" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "message_channels_tenant_isolation" ON "public"."message_channels" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."message_deliveries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "message_deliveries_admin_all" ON "public"."message_deliveries" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "message_deliveries_auth_read" ON "public"."message_deliveries" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."message_opt_ins" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "message_opt_ins_tenant_isolation" ON "public"."message_opt_ins" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."messages" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "messages_tenant_isolation" ON "public"."messages" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."mfa_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "mfa_settings_tenant_isolation" ON "public"."mfa_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."mpesa_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "mpesa_settings_tenant_isolation" ON "public"."mpesa_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."network_users" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "network_users_user_isolation" ON "public"."network_users" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."networks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "networks_admin_all" ON "public"."networks" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "networks_auth_read" ON "public"."networks" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."notification_preferences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "notification_preferences_user_isolation" ON "public"."notification_preferences" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."notification_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "notification_templates_tenant_isolation" ON "public"."notification_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "notifications_tenant_isolation" ON "public"."notifications" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."offline_packs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "offline_packs_tenant_isolation" ON "public"."offline_packs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."offline_sync_queue" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "offline_sync_queue_tenant_isolation" ON "public"."offline_sync_queue" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."onboarding_state" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "onboarding_state_service_access" ON "public"."onboarding_state" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "onboarding_state_user_access" ON "public"."onboarding_state" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."org_users" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "org_users_user_isolation" ON "public"."org_users" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."organization_billing_contacts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "organization_billing_contacts_org_isolation" ON "public"."organization_billing_contacts" USING (("organization_id" IN ( SELECT "organization_billing_contacts"."organization_id"
   FROM "public"."user_roles"
  WHERE ("user_roles"."user_id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."organization_institutions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "organization_institutions_tenant_isolation" ON "public"."organization_institutions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."organizations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "organizations_auth_read" ON "public"."organizations" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."otp_attempts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "otp_attempts_admin_all" ON "public"."otp_attempts" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "otp_attempts_auth_read" ON "public"."otp_attempts" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."otp_codes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "otp_codes_admin_all" ON "public"."otp_codes" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "otp_codes_auth_read" ON "public"."otp_codes" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."otp_verifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "otp_verifications_admin_all" ON "public"."otp_verifications" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "otp_verifications_auth_read" ON "public"."otp_verifications" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."parameter_catalog" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "parameter_catalog_admin_all" ON "public"."parameter_catalog" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "parameter_catalog_auth_read" ON "public"."parameter_catalog" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."parent_student_links" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "parent_student_links_admin_all" ON "public"."parent_student_links" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "parent_student_links_auth_read" ON "public"."parent_student_links" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."parent_verifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "parent_verifications_admin_all" ON "public"."parent_verifications" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "parent_verifications_auth_read" ON "public"."parent_verifications" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."parents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "parents_tenant_isolation" ON "public"."parents" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."payment_gateways" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payment_gateways_tenant_isolation" ON "public"."payment_gateways" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."payment_reconciliation" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payment_reconciliation_tenant_isolation" ON "public"."payment_reconciliation" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."payment_schedules" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payment_schedules_tenant_isolation" ON "public"."payment_schedules" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."payment_transactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payment_transactions_tenant_isolation" ON "public"."payment_transactions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."payment_webhooks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payment_webhooks_tenant_isolation" ON "public"."payment_webhooks" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."payments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payments_tenant_isolation" ON "public"."payments" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."performance_metrics" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "performance_metrics_tenant_isolation" ON "public"."performance_metrics" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."plan_builder_catalog" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "plan_builder_catalog_admin_all" ON "public"."plan_builder_catalog" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "plan_builder_catalog_auth_read" ON "public"."plan_builder_catalog" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."plan_catalog" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "plan_catalog_admin_all" ON "public"."plan_catalog" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "plan_catalog_auth_read" ON "public"."plan_catalog" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."plan_definitions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "plan_definitions_admin_all" ON "public"."plan_definitions" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "plan_definitions_auth_read" ON "public"."plan_definitions" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."plan_entitlements" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "plan_entitlements_admin_all" ON "public"."plan_entitlements" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "plan_entitlements_auth_read" ON "public"."plan_entitlements" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."plan_features" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "plan_features_admin_all" ON "public"."plan_features" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "plan_features_auth_read" ON "public"."plan_features" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."plan_instances" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "plan_instances_tenant_isolation" ON "public"."plan_instances" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."plan_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "plan_templates_admin_all" ON "public"."plan_templates" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "plan_templates_auth_read" ON "public"."plan_templates" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."platform_admins" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "platform_admins_user_isolation" ON "public"."platform_admins" USING (("id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."pricing_rules" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "pricing_rules_admin_all" ON "public"."pricing_rules" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "pricing_rules_auth_read" ON "public"."pricing_rules" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."pricing_tiers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "pricing_tiers_admin_all" ON "public"."pricing_tiers" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "pricing_tiers_auth_read" ON "public"."pricing_tiers" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."principal_invitations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "principal_invitations_tenant_isolation" ON "public"."principal_invitations" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."principal_transfer_requests" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "principal_transfer_requests_tenant_isolation" ON "public"."principal_transfer_requests" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles_delete" ON "public"."profiles" FOR DELETE USING (("id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "profiles_insert" ON "public"."profiles" FOR INSERT WITH CHECK (("id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "profiles_select" ON "public"."profiles" FOR SELECT USING ((("id" = ( SELECT "auth"."uid"() AS "uid")) OR ("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id"))));



CREATE POLICY "profiles_update" ON "public"."profiles" FOR UPDATE USING (("id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."programs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "programs_tenant_isolation" ON "public"."programs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."rate_limit_configs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rate_limit_configs_admin_all" ON "public"."rate_limit_configs" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "rate_limit_configs_platform_admin" ON "public"."rate_limit_configs" USING ("public"."is_platform_admin"());



ALTER TABLE "public"."rate_limit_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rate_limit_log_admin_all" ON "public"."rate_limit_log" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "rate_limit_log_platform_admin" ON "public"."rate_limit_log" USING ("public"."is_platform_admin"());



ALTER TABLE "public"."rate_limit_usage" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rate_limit_usage_admin_all" ON "public"."rate_limit_usage" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "rate_limit_usage_auth_read" ON "public"."rate_limit_usage" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."reauth_sessions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "reauth_sessions_user_isolation" ON "public"."reauth_sessions" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."receipt_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "receipt_templates_tenant_isolation" ON "public"."receipt_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."receipts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "receipts_tenant_isolation" ON "public"."receipts" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."reminder_schedule" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "reminder_schedule_tenant_isolation" ON "public"."reminder_schedule" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."report_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "report_templates_tenant_isolation" ON "public"."report_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."role_descriptions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "role_descriptions_admin_all" ON "public"."role_descriptions" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "role_descriptions_auth_read" ON "public"."role_descriptions" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."role_permissions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "role_permissions_admin_all" ON "public"."role_permissions" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "role_permissions_auth_read" ON "public"."role_permissions" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."scholarships" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "scholarships_tenant_isolation" ON "public"."scholarships" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."schools" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "schools_tenant_isolation" ON "public"."schools" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."security_audit_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "security_audit_log_isolation" ON "public"."security_audit_log" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."security_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "security_settings_tenant_isolation" ON "public"."security_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."signup_intents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "signup_intents_admin_all" ON "public"."signup_intents" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "signup_intents_auth_read" ON "public"."signup_intents" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."sms_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "sms_settings_tenant_isolation" ON "public"."sms_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."sso_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "sso_settings_tenant_isolation" ON "public"."sso_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."staff" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."staff_departments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "staff_departments_admin_all" ON "public"."staff_departments" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "staff_departments_auth_read" ON "public"."staff_departments" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."staff_documents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "staff_documents_tenant_isolation" ON "public"."staff_documents" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."staff_qualifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "staff_qualifications_admin_all" ON "public"."staff_qualifications" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "staff_qualifications_auth_read" ON "public"."staff_qualifications" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "staff_tenant_isolation" ON "public"."staff" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."stripe_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "stripe_settings_tenant_isolation" ON "public"."stripe_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."stripe_webhook_events" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "stripe_webhook_events_tenant_isolation" ON "public"."stripe_webhook_events" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_attendance_summary" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_attendance_summary_tenant_isolation" ON "public"."student_attendance_summary" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_clubs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_clubs_admin_all" ON "public"."student_clubs" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "student_clubs_auth_read" ON "public"."student_clubs" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."student_documents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_documents_tenant_isolation" ON "public"."student_documents" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_fees" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_fees_tenant_isolation" ON "public"."student_fees" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_guardians" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_guardians_admin_all" ON "public"."student_guardians" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "student_guardians_auth_read" ON "public"."student_guardians" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."student_hostel" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_hostel_tenant_isolation" ON "public"."student_hostel" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_pin_verification" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_pin_verification_admin_all" ON "public"."student_pin_verification" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "student_pin_verification_auth_read" ON "public"."student_pin_verification" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."student_scholarships" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_scholarships_tenant_isolation" ON "public"."student_scholarships" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_transfers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_transfers_tenant_isolation" ON "public"."student_transfers" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_transport" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_transport_tenant_isolation" ON "public"."student_transport" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."students" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "students_tenant_isolation" ON "public"."students" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."subscription_addons" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subscription_addons_admin_all" ON "public"."subscription_addons" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "subscription_addons_auth_read" ON "public"."subscription_addons" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."subscription_assignments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subscription_assignments_tenant_isolation" ON "public"."subscription_assignments" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."subscription_invoices" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subscription_invoices_org_isolation" ON "public"."subscription_invoices" USING (("organization_id" IN ( SELECT "subscription_invoices"."organization_id"
   FROM "public"."user_roles"
  WHERE ("user_roles"."user_id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."subscription_line_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subscription_line_items_admin_all" ON "public"."subscription_line_items" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "subscription_line_items_auth_read" ON "public"."subscription_line_items" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."subscription_payments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subscription_payments_admin_all" ON "public"."subscription_payments" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "subscription_payments_auth_read" ON "public"."subscription_payments" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."subscription_plans" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subscription_plans_admin_all" ON "public"."subscription_plans" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "subscription_plans_auth_read" ON "public"."subscription_plans" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."supported_locales" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "supported_locales_admin_all" ON "public"."supported_locales" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "supported_locales_auth_read" ON "public"."supported_locales" FOR SELECT TO "authenticated" USING ((( SELECT "auth"."uid"() AS "uid") IS NOT NULL));



ALTER TABLE "public"."system_health_metrics" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "system_health_metrics_admin_all" ON "public"."system_health_metrics" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "system_health_metrics_auth_read" ON "public"."system_health_metrics" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."system_metrics" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "system_metrics_admin_all" ON "public"."system_metrics" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "system_metrics_platform_admin" ON "public"."system_metrics" USING ("public"."is_platform_admin"());



ALTER TABLE "public"."system_notifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "system_notifications_admin_all" ON "public"."system_notifications" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "system_notifications_auth_read" ON "public"."system_notifications" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."system_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "system_settings_admin_all" ON "public"."system_settings" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "system_settings_platform_admin" ON "public"."system_settings" USING ("public"."is_platform_admin"());



ALTER TABLE "public"."tenant_addons" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_addons_tenant_isolation" ON "public"."tenant_addons" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenant_config" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_config_tenant_isolation" ON "public"."tenant_config" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenant_feature_flags" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_feature_flags_tenant_isolation" ON "public"."tenant_feature_flags" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenant_feature_overrides" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_feature_overrides_tenant_isolation" ON "public"."tenant_feature_overrides" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenant_plans" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_plans_tenant_isolation" ON "public"."tenant_plans" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenant_subscription" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_subscription_tenant_isolation" ON "public"."tenant_subscription" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenants" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenants_auth_read" ON "public"."tenants" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."terms" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "terms_tenant_isolation" ON "public"."terms" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."timetable_slots" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "timetable_slots_tenant_isolation" ON "public"."timetable_slots" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."timetable_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "timetable_templates_tenant_isolation" ON "public"."timetable_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."translations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "translations_tenant_isolation" ON "public"."translations" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."transport_routes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "transport_routes_tenant_isolation" ON "public"."transport_routes" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."upgrade_requests" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "upgrade_requests_tenant_isolation" ON "public"."upgrade_requests" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."usage_counters" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "usage_counters_tenant_isolation" ON "public"."usage_counters" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."usage_events" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "usage_events_tenant_isolation" ON "public"."usage_events" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."usage_snapshots_daily" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "usage_snapshots_daily_isolation" ON "public"."usage_snapshots_daily" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."user_accessibility_preferences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_accessibility_preferences_user_isolation" ON "public"."user_accessibility_preferences" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_identity" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_identity_user_isolation" ON "public"."user_identity" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_locale_preferences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_locale_preferences_user_isolation" ON "public"."user_locale_preferences" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_mfa" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_mfa_user_isolation" ON "public"."user_mfa" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_roles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_roles_own_access" ON "public"."user_roles" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "user_roles_service_access" ON "public"."user_roles" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."user_schools" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_schools_user_isolation" ON "public"."user_schools" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_sessions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_sessions_tenant_isolation" ON "public"."user_sessions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."username_identities" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "username_identities_service_access" ON "public"."username_identities" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "username_identities_user_access" ON "public"."username_identities" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."webhook_deliveries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "webhook_deliveries_admin_all" ON "public"."webhook_deliveries" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "webhook_deliveries_platform_admin" ON "public"."webhook_deliveries" USING ("public"."is_platform_admin"());



ALTER TABLE "public"."webhook_endpoints" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "webhook_endpoints_isolation" ON "public"."webhook_endpoints" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."webhook_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "webhook_logs_isolation" ON "public"."webhook_logs" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."whatsapp_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "whatsapp_settings_tenant_isolation" ON "public"."whatsapp_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."workflow_executions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "workflow_executions_tenant_isolation" ON "public"."workflow_executions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

























































































































































GRANT ALL ON FUNCTION "public"."acquire_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."acquire_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."acquire_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."assign_hod"("p_department_id" "uuid", "p_new_hod_id" "uuid", "p_reason" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."assign_hod"("p_department_id" "uuid", "p_new_hod_id" "uuid", "p_reason" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."assign_hod"("p_department_id" "uuid", "p_new_hod_id" "uuid", "p_reason" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."auto_enroll_core_subjects"("p_student_id" "uuid", "p_class_section_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."auto_enroll_core_subjects"("p_student_id" "uuid", "p_class_section_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."auto_enroll_core_subjects"("p_student_id" "uuid", "p_class_section_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_and_increment_quota_atomic"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."check_and_increment_quota_atomic"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_and_increment_quota_atomic"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."check_quota_available"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."check_quota_available"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_quota_available"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_endpoint_key" "text", "p_scope_id" "text", "p_scope_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_endpoint_key" "text", "p_scope_id" "text", "p_scope_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_endpoint_key" "text", "p_scope_id" "text", "p_scope_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_term_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_term_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_term_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_api_key"("p_name" "text", "p_scopes" "text"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."create_api_key"("p_name" "text", "p_scopes" "text"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_api_key"("p_name" "text", "p_scopes" "text"[]) TO "service_role";



GRANT ALL ON FUNCTION "public"."create_invoice_with_items"("p_student_id" "uuid", "p_term_id" "uuid", "p_items" json, "p_notes" "text", "p_due_date" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."create_invoice_with_items"("p_student_id" "uuid", "p_term_id" "uuid", "p_items" json, "p_notes" "text", "p_due_date" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_invoice_with_items"("p_student_id" "uuid", "p_term_id" "uuid", "p_items" json, "p_notes" "text", "p_due_date" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_staff_member_atomic"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_role" "text", "p_department_id" "text", "p_hire_date" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_staff_member_atomic"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_role" "text", "p_department_id" "text", "p_hire_date" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_staff_member_atomic"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_role" "text", "p_department_id" "text", "p_hire_date" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_staff_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_department_id" "uuid", "p_hire_date" "date") TO "anon";
GRANT ALL ON FUNCTION "public"."create_staff_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_department_id" "uuid", "p_hire_date" "date") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_staff_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_department_id" "uuid", "p_hire_date" "date") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_date_of_birth" "date", "p_gender" "text", "p_admission_number" "text", "p_admission_date" "date", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_date_of_birth" "date", "p_gender" "text", "p_admission_number" "text", "p_admission_date" "date", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_date_of_birth" "date", "p_gender" "text", "p_admission_number" "text", "p_admission_date" "date", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_admission_number" "text", "p_admission_date" "date", "p_date_of_birth" "date", "p_gender" "text", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_admission_number" "text", "p_admission_date" "date", "p_date_of_birth" "date", "p_gender" "text", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_student_with_profile"("p_full_name" "text", "p_email" "text", "p_phone" "text", "p_admission_number" "text", "p_admission_date" "date", "p_date_of_birth" "date", "p_gender" "text", "p_guardian_name" "text", "p_guardian_phone" "text", "p_guardian_email" "text", "p_guardian_relationship" "text", "p_medical_info" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."current_tenant_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."current_tenant_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_tenant_id"() TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_receipt_number"("p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."generate_receipt_number"("p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_receipt_number"("p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_class_subjects"("p_class_section_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_class_subjects"("p_class_section_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_class_subjects"("p_class_section_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_effective_roles"("p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_effective_roles"("p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_effective_roles"("p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_event_attendees"("p_event_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_event_attendees"("p_event_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_event_attendees"("p_event_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_network_analytics"("p_organization_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_network_analytics"("p_organization_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_network_analytics"("p_organization_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_overdue_invoices"("days_overdue" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_overdue_invoices"("days_overdue" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_overdue_invoices"("days_overdue" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_staff_departments"("p_staff_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_staff_departments"("p_staff_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_staff_departments"("p_staff_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_tenant_entitlements"("p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_tenant_entitlements"("p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_tenant_entitlements"("p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_tenant_entitlements_v2"("p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_tenant_entitlements_v2"("p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_tenant_entitlements_v2"("p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_organizations"("_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_organizations"("_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_organizations"("_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."has_role"("_user_id" "uuid", "_role" "public"."app_role") TO "anon";
GRANT ALL ON FUNCTION "public"."has_role"("_user_id" "uuid", "_role" "public"."app_role") TO "authenticated";
GRANT ALL ON FUNCTION "public"."has_role"("_user_id" "uuid", "_role" "public"."app_role") TO "service_role";



GRANT ALL ON FUNCTION "public"."has_role_in_department"("p_user_id" "uuid", "p_role" "text", "p_department_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."has_role_in_department"("p_user_id" "uuid", "p_role" "text", "p_department_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."has_role_in_department"("p_user_id" "uuid", "p_role" "text", "p_department_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_pack_downloads"("pack_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_pack_downloads"("pack_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_pack_downloads"("pack_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_resource_download"("p_resource_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_resource_download"("p_resource_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_resource_download"("p_resource_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."increment_usage_counter"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."increment_usage_counter"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_usage_counter"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."initialize_communication_permissions"("p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."initialize_communication_permissions"("p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."initialize_communication_permissions"("p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."initialize_tenant_for_group_signup"("p_org_name" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."initialize_tenant_for_group_signup"("p_org_name" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."initialize_tenant_for_group_signup"("p_org_name" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."initialize_tenant_for_signup"("p_school_name" "text", "p_school_type" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."initialize_tenant_for_signup"("p_school_name" "text", "p_school_type" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."initialize_tenant_for_signup"("p_school_name" "text", "p_school_type" "text", "p_country_code" "text", "p_currency" "text", "p_full_name" "text", "p_email" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_email_whitelisted"("p_email" "text", "p_user_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."is_email_whitelisted"("p_email" "text", "p_user_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_email_whitelisted"("p_email" "text", "p_user_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_homeroom_teacher"("p_user_id" "uuid", "p_class_section_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_homeroom_teacher"("p_user_id" "uuid", "p_class_section_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_homeroom_teacher"("p_user_id" "uuid", "p_class_section_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_network_admin"("p_network_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_network_admin"("p_network_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_network_admin"("p_network_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_org_admin"("_org_id" "uuid", "_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_org_admin"("_org_id" "uuid", "_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_org_admin"("_org_id" "uuid", "_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_org_billing"("_org_id" "uuid", "_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_org_billing"("_org_id" "uuid", "_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_org_billing"("_org_id" "uuid", "_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_org_member"("_org_id" "uuid", "_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."is_org_member"("_org_id" "uuid", "_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_org_member"("_org_id" "uuid", "_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."is_platform_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_platform_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_platform_admin"() TO "service_role";



GRANT ALL ON FUNCTION "public"."notify_hod_assignment"("p_assigned_by_name" "text", "p_department_id" "uuid", "p_department_name" "text", "p_new_hod_id" "uuid", "p_old_hod_id" "uuid", "p_school_id" "uuid", "p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."notify_hod_assignment"("p_assigned_by_name" "text", "p_department_id" "uuid", "p_department_name" "text", "p_new_hod_id" "uuid", "p_old_hod_id" "uuid", "p_school_id" "uuid", "p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_hod_assignment"("p_assigned_by_name" "text", "p_department_id" "uuid", "p_department_name" "text", "p_new_hod_id" "uuid", "p_old_hod_id" "uuid", "p_school_id" "uuid", "p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."record_payment_atomic"("p_invoice_id" "uuid", "p_amount" numeric, "p_payment_method" "text", "p_payment_reference" "text", "p_transaction_id" "text", "p_phone_number" "text", "p_idempotency_key" "text", "p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."record_payment_atomic"("p_invoice_id" "uuid", "p_amount" numeric, "p_payment_method" "text", "p_payment_reference" "text", "p_transaction_id" "text", "p_phone_number" "text", "p_idempotency_key" "text", "p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."record_payment_atomic"("p_invoice_id" "uuid", "p_amount" numeric, "p_payment_method" "text", "p_payment_reference" "text", "p_transaction_id" "text", "p_phone_number" "text", "p_idempotency_key" "text", "p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."release_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."release_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."release_import_lock"("p_entity_type" "text", "p_tenant_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."revoke_all_other_sessions"("p_current_session_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."revoke_all_other_sessions"("p_current_session_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."revoke_all_other_sessions"("p_current_session_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."revoke_user_session"("p_session_id" "uuid", "p_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."revoke_user_session"("p_session_id" "uuid", "p_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."revoke_user_session"("p_session_id" "uuid", "p_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."username_exists"("p_username" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."username_exists"("p_username" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."username_exists"("p_username" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."validate_option_group_selections"("p_student_id" "uuid", "p_selections" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."validate_option_group_selections"("p_student_id" "uuid", "p_selections" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_option_group_selections"("p_student_id" "uuid", "p_selections" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."validate_username"("p_username" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."validate_username"("p_username" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_username"("p_username" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."verify_invitation_and_setup"("p_email" "text", "p_temporary_password" "text", "p_new_password" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."verify_invitation_and_setup"("p_email" "text", "p_temporary_password" "text", "p_new_password" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."verify_invitation_and_setup"("p_email" "text", "p_temporary_password" "text", "p_new_password" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."verify_receipt_uniqueness"("p_receipt_number" "text", "p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."verify_receipt_uniqueness"("p_receipt_number" "text", "p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."verify_receipt_uniqueness"("p_receipt_number" "text", "p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."verify_student_pin"("p_admission_number" "text", "p_date_of_birth" "date", "p_pin" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."verify_student_pin"("p_admission_number" "text", "p_date_of_birth" "date", "p_pin" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."verify_student_pin"("p_admission_number" "text", "p_date_of_birth" "date", "p_pin" "text") TO "service_role";


















GRANT ALL ON TABLE "public"."academic_years" TO "anon";
GRANT ALL ON TABLE "public"."academic_years" TO "authenticated";
GRANT ALL ON TABLE "public"."academic_years" TO "service_role";



GRANT ALL ON TABLE "public"."accessibility_preferences" TO "anon";
GRANT ALL ON TABLE "public"."accessibility_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."accessibility_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."activities" TO "anon";
GRANT ALL ON TABLE "public"."activities" TO "authenticated";
GRANT ALL ON TABLE "public"."activities" TO "service_role";



GRANT ALL ON TABLE "public"."addon_catalog" TO "anon";
GRANT ALL ON TABLE "public"."addon_catalog" TO "authenticated";
GRANT ALL ON TABLE "public"."addon_catalog" TO "service_role";



GRANT ALL ON TABLE "public"."admission_counters" TO "anon";
GRANT ALL ON TABLE "public"."admission_counters" TO "authenticated";
GRANT ALL ON TABLE "public"."admission_counters" TO "service_role";



GRANT ALL ON TABLE "public"."admission_number_formats" TO "anon";
GRANT ALL ON TABLE "public"."admission_number_formats" TO "authenticated";
GRANT ALL ON TABLE "public"."admission_number_formats" TO "service_role";



GRANT ALL ON TABLE "public"."analytics_events" TO "anon";
GRANT ALL ON TABLE "public"."analytics_events" TO "authenticated";
GRANT ALL ON TABLE "public"."analytics_events" TO "service_role";



GRANT ALL ON TABLE "public"."announcements" TO "anon";
GRANT ALL ON TABLE "public"."announcements" TO "authenticated";
GRANT ALL ON TABLE "public"."announcements" TO "service_role";



GRANT ALL ON TABLE "public"."api_keys" TO "anon";
GRANT ALL ON TABLE "public"."api_keys" TO "authenticated";
GRANT ALL ON TABLE "public"."api_keys" TO "service_role";



GRANT ALL ON TABLE "public"."assessment_coverage" TO "anon";
GRANT ALL ON TABLE "public"."assessment_coverage" TO "authenticated";
GRANT ALL ON TABLE "public"."assessment_coverage" TO "service_role";



GRANT ALL ON TABLE "public"."assessments" TO "anon";
GRANT ALL ON TABLE "public"."assessments" TO "authenticated";
GRANT ALL ON TABLE "public"."assessments" TO "service_role";



GRANT ALL ON TABLE "public"."attendance_records" TO "anon";
GRANT ALL ON TABLE "public"."attendance_records" TO "authenticated";
GRANT ALL ON TABLE "public"."attendance_records" TO "service_role";



GRANT ALL ON TABLE "public"."attendance_sessions" TO "anon";
GRANT ALL ON TABLE "public"."attendance_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."attendance_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."audit_logs" TO "anon";
GRANT ALL ON TABLE "public"."audit_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."audit_logs" TO "service_role";



GRANT ALL ON TABLE "public"."automation_workflows" TO "anon";
GRANT ALL ON TABLE "public"."automation_workflows" TO "authenticated";
GRANT ALL ON TABLE "public"."automation_workflows" TO "service_role";



GRANT ALL ON TABLE "public"."backup_logs" TO "anon";
GRANT ALL ON TABLE "public"."backup_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."backup_logs" TO "service_role";



GRANT ALL ON TABLE "public"."bank_accounts" TO "anon";
GRANT ALL ON TABLE "public"."bank_accounts" TO "authenticated";
GRANT ALL ON TABLE "public"."bank_accounts" TO "service_role";



GRANT ALL ON TABLE "public"."bank_transactions" TO "anon";
GRANT ALL ON TABLE "public"."bank_transactions" TO "authenticated";
GRANT ALL ON TABLE "public"."bank_transactions" TO "service_role";



GRANT ALL ON TABLE "public"."bank_transfers" TO "anon";
GRANT ALL ON TABLE "public"."bank_transfers" TO "authenticated";
GRANT ALL ON TABLE "public"."bank_transfers" TO "service_role";



GRANT ALL ON TABLE "public"."batch_operations" TO "anon";
GRANT ALL ON TABLE "public"."batch_operations" TO "authenticated";
GRANT ALL ON TABLE "public"."batch_operations" TO "service_role";



GRANT ALL ON TABLE "public"."billing_history" TO "anon";
GRANT ALL ON TABLE "public"."billing_history" TO "authenticated";
GRANT ALL ON TABLE "public"."billing_history" TO "service_role";



GRANT ALL ON TABLE "public"."broadcast_logs" TO "anon";
GRANT ALL ON TABLE "public"."broadcast_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."broadcast_logs" TO "service_role";



GRANT ALL ON TABLE "public"."calendar_event_attendees" TO "anon";
GRANT ALL ON TABLE "public"."calendar_event_attendees" TO "authenticated";
GRANT ALL ON TABLE "public"."calendar_event_attendees" TO "service_role";



GRANT ALL ON TABLE "public"."calendar_event_reminders" TO "anon";
GRANT ALL ON TABLE "public"."calendar_event_reminders" TO "authenticated";
GRANT ALL ON TABLE "public"."calendar_event_reminders" TO "service_role";



GRANT ALL ON TABLE "public"."calendar_events" TO "anon";
GRANT ALL ON TABLE "public"."calendar_events" TO "authenticated";
GRANT ALL ON TABLE "public"."calendar_events" TO "service_role";



GRANT ALL ON TABLE "public"."certificate_templates" TO "anon";
GRANT ALL ON TABLE "public"."certificate_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."certificate_templates" TO "service_role";



GRANT ALL ON TABLE "public"."class_sections" TO "anon";
GRANT ALL ON TABLE "public"."class_sections" TO "authenticated";
GRANT ALL ON TABLE "public"."class_sections" TO "service_role";



GRANT ALL ON TABLE "public"."clubs" TO "anon";
GRANT ALL ON TABLE "public"."clubs" TO "authenticated";
GRANT ALL ON TABLE "public"."clubs" TO "service_role";



GRANT ALL ON TABLE "public"."communication_permissions" TO "anon";
GRANT ALL ON TABLE "public"."communication_permissions" TO "authenticated";
GRANT ALL ON TABLE "public"."communication_permissions" TO "service_role";



GRANT ALL ON TABLE "public"."communication_quota_usage" TO "anon";
GRANT ALL ON TABLE "public"."communication_quota_usage" TO "authenticated";
GRANT ALL ON TABLE "public"."communication_quota_usage" TO "service_role";



GRANT ALL ON TABLE "public"."communication_recipients" TO "anon";
GRANT ALL ON TABLE "public"."communication_recipients" TO "authenticated";
GRANT ALL ON TABLE "public"."communication_recipients" TO "service_role";



GRANT ALL ON TABLE "public"."communication_settings" TO "anon";
GRANT ALL ON TABLE "public"."communication_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."communication_settings" TO "service_role";



GRANT ALL ON TABLE "public"."communication_templates" TO "anon";
GRANT ALL ON TABLE "public"."communication_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."communication_templates" TO "service_role";



GRANT ALL ON TABLE "public"."communications" TO "anon";
GRANT ALL ON TABLE "public"."communications" TO "authenticated";
GRANT ALL ON TABLE "public"."communications" TO "service_role";



GRANT ALL ON TABLE "public"."consents" TO "anon";
GRANT ALL ON TABLE "public"."consents" TO "authenticated";
GRANT ALL ON TABLE "public"."consents" TO "service_role";



GRANT ALL ON TABLE "public"."contract_overrides" TO "anon";
GRANT ALL ON TABLE "public"."contract_overrides" TO "authenticated";
GRANT ALL ON TABLE "public"."contract_overrides" TO "service_role";



GRANT ALL ON TABLE "public"."country_calendar_settings" TO "anon";
GRANT ALL ON TABLE "public"."country_calendar_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."country_calendar_settings" TO "service_role";



GRANT ALL ON TABLE "public"."country_presets" TO "anon";
GRANT ALL ON TABLE "public"."country_presets" TO "authenticated";
GRANT ALL ON TABLE "public"."country_presets" TO "service_role";



GRANT ALL ON TABLE "public"."course_materials" TO "anon";
GRANT ALL ON TABLE "public"."course_materials" TO "authenticated";
GRANT ALL ON TABLE "public"."course_materials" TO "service_role";



GRANT ALL ON TABLE "public"."course_units" TO "anon";
GRANT ALL ON TABLE "public"."course_units" TO "authenticated";
GRANT ALL ON TABLE "public"."course_units" TO "service_role";



GRANT ALL ON TABLE "public"."courses" TO "anon";
GRANT ALL ON TABLE "public"."courses" TO "authenticated";
GRANT ALL ON TABLE "public"."courses" TO "service_role";



GRANT ALL ON TABLE "public"."department_delegations" TO "anon";
GRANT ALL ON TABLE "public"."department_delegations" TO "authenticated";
GRANT ALL ON TABLE "public"."department_delegations" TO "service_role";



GRANT ALL ON TABLE "public"."department_presets" TO "anon";
GRANT ALL ON TABLE "public"."department_presets" TO "authenticated";
GRANT ALL ON TABLE "public"."department_presets" TO "service_role";



GRANT ALL ON TABLE "public"."departments" TO "anon";
GRANT ALL ON TABLE "public"."departments" TO "authenticated";
GRANT ALL ON TABLE "public"."departments" TO "service_role";



GRANT ALL ON TABLE "public"."deployments" TO "anon";
GRANT ALL ON TABLE "public"."deployments" TO "authenticated";
GRANT ALL ON TABLE "public"."deployments" TO "service_role";



GRANT ALL ON TABLE "public"."email_settings" TO "anon";
GRANT ALL ON TABLE "public"."email_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."email_settings" TO "service_role";



GRANT ALL ON TABLE "public"."email_whitelist" TO "anon";
GRANT ALL ON TABLE "public"."email_whitelist" TO "authenticated";
GRANT ALL ON TABLE "public"."email_whitelist" TO "service_role";



GRANT ALL ON TABLE "public"."enrollment_history" TO "anon";
GRANT ALL ON TABLE "public"."enrollment_history" TO "authenticated";
GRANT ALL ON TABLE "public"."enrollment_history" TO "service_role";



GRANT ALL ON TABLE "public"."enrollments" TO "anon";
GRANT ALL ON TABLE "public"."enrollments" TO "authenticated";
GRANT ALL ON TABLE "public"."enrollments" TO "service_role";



GRANT ALL ON TABLE "public"."entitlement_denials" TO "anon";
GRANT ALL ON TABLE "public"."entitlement_denials" TO "authenticated";
GRANT ALL ON TABLE "public"."entitlement_denials" TO "service_role";



GRANT ALL ON TABLE "public"."error_logs" TO "anon";
GRANT ALL ON TABLE "public"."error_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."error_logs" TO "service_role";



GRANT ALL ON TABLE "public"."exam_papers" TO "anon";
GRANT ALL ON TABLE "public"."exam_papers" TO "authenticated";
GRANT ALL ON TABLE "public"."exam_papers" TO "service_role";



GRANT ALL ON TABLE "public"."expense_categories" TO "anon";
GRANT ALL ON TABLE "public"."expense_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."expense_categories" TO "service_role";



GRANT ALL ON TABLE "public"."expenses" TO "anon";
GRANT ALL ON TABLE "public"."expenses" TO "authenticated";
GRANT ALL ON TABLE "public"."expenses" TO "service_role";



GRANT ALL ON TABLE "public"."feature_catalog" TO "anon";
GRANT ALL ON TABLE "public"."feature_catalog" TO "authenticated";
GRANT ALL ON TABLE "public"."feature_catalog" TO "service_role";



GRANT ALL ON TABLE "public"."feature_flags" TO "anon";
GRANT ALL ON TABLE "public"."feature_flags" TO "authenticated";
GRANT ALL ON TABLE "public"."feature_flags" TO "service_role";



GRANT ALL ON TABLE "public"."feature_levels" TO "anon";
GRANT ALL ON TABLE "public"."feature_levels" TO "authenticated";
GRANT ALL ON TABLE "public"."feature_levels" TO "service_role";



GRANT ALL ON TABLE "public"."fee_profiles" TO "anon";
GRANT ALL ON TABLE "public"."fee_profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_profiles" TO "service_role";



GRANT ALL ON TABLE "public"."fee_structures" TO "anon";
GRANT ALL ON TABLE "public"."fee_structures" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_structures" TO "service_role";



GRANT ALL ON TABLE "public"."fee_types" TO "anon";
GRANT ALL ON TABLE "public"."fee_types" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_types" TO "service_role";



GRANT ALL ON TABLE "public"."fee_waivers" TO "anon";
GRANT ALL ON TABLE "public"."fee_waivers" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_waivers" TO "service_role";



GRANT ALL ON TABLE "public"."grade_audits" TO "anon";
GRANT ALL ON TABLE "public"."grade_audits" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_audits" TO "service_role";



GRANT ALL ON TABLE "public"."grade_distribution" TO "anon";
GRANT ALL ON TABLE "public"."grade_distribution" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_distribution" TO "service_role";



GRANT ALL ON TABLE "public"."grade_scale_definitions" TO "anon";
GRANT ALL ON TABLE "public"."grade_scale_definitions" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_scale_definitions" TO "service_role";



GRANT ALL ON TABLE "public"."grade_scale_settings" TO "anon";
GRANT ALL ON TABLE "public"."grade_scale_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_scale_settings" TO "service_role";



GRANT ALL ON TABLE "public"."grades" TO "anon";
GRANT ALL ON TABLE "public"."grades" TO "authenticated";
GRANT ALL ON TABLE "public"."grades" TO "service_role";



GRANT ALL ON TABLE "public"."grading_rubrics" TO "anon";
GRANT ALL ON TABLE "public"."grading_rubrics" TO "authenticated";
GRANT ALL ON TABLE "public"."grading_rubrics" TO "service_role";



GRANT ALL ON TABLE "public"."grading_systems" TO "anon";
GRANT ALL ON TABLE "public"."grading_systems" TO "authenticated";
GRANT ALL ON TABLE "public"."grading_systems" TO "service_role";



GRANT ALL ON TABLE "public"."guardians" TO "anon";
GRANT ALL ON TABLE "public"."guardians" TO "authenticated";
GRANT ALL ON TABLE "public"."guardians" TO "service_role";



GRANT ALL ON TABLE "public"."hod_assignments" TO "anon";
GRANT ALL ON TABLE "public"."hod_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."hod_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."hostel_blocks" TO "anon";
GRANT ALL ON TABLE "public"."hostel_blocks" TO "authenticated";
GRANT ALL ON TABLE "public"."hostel_blocks" TO "service_role";



GRANT ALL ON TABLE "public"."hostel_rooms" TO "anon";
GRANT ALL ON TABLE "public"."hostel_rooms" TO "authenticated";
GRANT ALL ON TABLE "public"."hostel_rooms" TO "service_role";



GRANT ALL ON TABLE "public"."households" TO "anon";
GRANT ALL ON TABLE "public"."households" TO "authenticated";
GRANT ALL ON TABLE "public"."households" TO "service_role";



GRANT ALL ON TABLE "public"."idempotency_keys" TO "anon";
GRANT ALL ON TABLE "public"."idempotency_keys" TO "authenticated";
GRANT ALL ON TABLE "public"."idempotency_keys" TO "service_role";



GRANT ALL ON TABLE "public"."impersonation_sessions" TO "anon";
GRANT ALL ON TABLE "public"."impersonation_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."impersonation_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."import_audit_log" TO "anon";
GRANT ALL ON TABLE "public"."import_audit_log" TO "authenticated";
GRANT ALL ON TABLE "public"."import_audit_log" TO "service_role";



GRANT ALL ON TABLE "public"."import_history" TO "anon";
GRANT ALL ON TABLE "public"."import_history" TO "authenticated";
GRANT ALL ON TABLE "public"."import_history" TO "service_role";



GRANT ALL ON TABLE "public"."import_idempotency_keys" TO "anon";
GRANT ALL ON TABLE "public"."import_idempotency_keys" TO "authenticated";
GRANT ALL ON TABLE "public"."import_idempotency_keys" TO "service_role";



GRANT ALL ON TABLE "public"."import_locks" TO "anon";
GRANT ALL ON TABLE "public"."import_locks" TO "authenticated";
GRANT ALL ON TABLE "public"."import_locks" TO "service_role";



GRANT ALL ON TABLE "public"."institutional_domains" TO "anon";
GRANT ALL ON TABLE "public"."institutional_domains" TO "authenticated";
GRANT ALL ON TABLE "public"."institutional_domains" TO "service_role";



GRANT ALL ON TABLE "public"."integration_logs" TO "anon";
GRANT ALL ON TABLE "public"."integration_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."integration_logs" TO "service_role";



GRANT ALL ON TABLE "public"."integration_settings" TO "anon";
GRANT ALL ON TABLE "public"."integration_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."integration_settings" TO "service_role";



GRANT ALL ON TABLE "public"."invoice_items" TO "anon";
GRANT ALL ON TABLE "public"."invoice_items" TO "authenticated";
GRANT ALL ON TABLE "public"."invoice_items" TO "service_role";



GRANT ALL ON TABLE "public"."invoice_templates" TO "anon";
GRANT ALL ON TABLE "public"."invoice_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."invoice_templates" TO "service_role";



GRANT ALL ON TABLE "public"."invoices" TO "anon";
GRANT ALL ON TABLE "public"."invoices" TO "authenticated";
GRANT ALL ON TABLE "public"."invoices" TO "service_role";



GRANT ALL ON TABLE "public"."library_books" TO "anon";
GRANT ALL ON TABLE "public"."library_books" TO "authenticated";
GRANT ALL ON TABLE "public"."library_books" TO "service_role";



GRANT ALL ON TABLE "public"."library_checkouts" TO "anon";
GRANT ALL ON TABLE "public"."library_checkouts" TO "authenticated";
GRANT ALL ON TABLE "public"."library_checkouts" TO "service_role";



GRANT ALL ON TABLE "public"."library_transactions" TO "anon";
GRANT ALL ON TABLE "public"."library_transactions" TO "authenticated";
GRANT ALL ON TABLE "public"."library_transactions" TO "service_role";



GRANT ALL ON TABLE "public"."mean_score_cache" TO "anon";
GRANT ALL ON TABLE "public"."mean_score_cache" TO "authenticated";
GRANT ALL ON TABLE "public"."mean_score_cache" TO "service_role";



GRANT ALL ON TABLE "public"."message_approvals" TO "anon";
GRANT ALL ON TABLE "public"."message_approvals" TO "authenticated";
GRANT ALL ON TABLE "public"."message_approvals" TO "service_role";



GRANT ALL ON TABLE "public"."message_channels" TO "anon";
GRANT ALL ON TABLE "public"."message_channels" TO "authenticated";
GRANT ALL ON TABLE "public"."message_channels" TO "service_role";



GRANT ALL ON TABLE "public"."message_deliveries" TO "anon";
GRANT ALL ON TABLE "public"."message_deliveries" TO "authenticated";
GRANT ALL ON TABLE "public"."message_deliveries" TO "service_role";



GRANT ALL ON TABLE "public"."message_opt_ins" TO "anon";
GRANT ALL ON TABLE "public"."message_opt_ins" TO "authenticated";
GRANT ALL ON TABLE "public"."message_opt_ins" TO "service_role";



GRANT ALL ON TABLE "public"."messages" TO "anon";
GRANT ALL ON TABLE "public"."messages" TO "authenticated";
GRANT ALL ON TABLE "public"."messages" TO "service_role";



GRANT ALL ON TABLE "public"."mfa_settings" TO "anon";
GRANT ALL ON TABLE "public"."mfa_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."mfa_settings" TO "service_role";



GRANT ALL ON TABLE "public"."mpesa_settings" TO "anon";
GRANT ALL ON TABLE "public"."mpesa_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."mpesa_settings" TO "service_role";



GRANT ALL ON TABLE "public"."network_users" TO "anon";
GRANT ALL ON TABLE "public"."network_users" TO "authenticated";
GRANT ALL ON TABLE "public"."network_users" TO "service_role";



GRANT ALL ON TABLE "public"."networks" TO "anon";
GRANT ALL ON TABLE "public"."networks" TO "authenticated";
GRANT ALL ON TABLE "public"."networks" TO "service_role";



GRANT ALL ON TABLE "public"."notification_preferences" TO "anon";
GRANT ALL ON TABLE "public"."notification_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."notification_templates" TO "anon";
GRANT ALL ON TABLE "public"."notification_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_templates" TO "service_role";



GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";



GRANT ALL ON TABLE "public"."offline_packs" TO "anon";
GRANT ALL ON TABLE "public"."offline_packs" TO "authenticated";
GRANT ALL ON TABLE "public"."offline_packs" TO "service_role";



GRANT ALL ON TABLE "public"."offline_sync_queue" TO "anon";
GRANT ALL ON TABLE "public"."offline_sync_queue" TO "authenticated";
GRANT ALL ON TABLE "public"."offline_sync_queue" TO "service_role";



GRANT ALL ON TABLE "public"."onboarding_state" TO "anon";
GRANT ALL ON TABLE "public"."onboarding_state" TO "authenticated";
GRANT ALL ON TABLE "public"."onboarding_state" TO "service_role";



GRANT ALL ON TABLE "public"."org_users" TO "anon";
GRANT ALL ON TABLE "public"."org_users" TO "authenticated";
GRANT ALL ON TABLE "public"."org_users" TO "service_role";



GRANT ALL ON TABLE "public"."organization_billing_contacts" TO "anon";
GRANT ALL ON TABLE "public"."organization_billing_contacts" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_billing_contacts" TO "service_role";



GRANT ALL ON TABLE "public"."organization_institutions" TO "anon";
GRANT ALL ON TABLE "public"."organization_institutions" TO "authenticated";
GRANT ALL ON TABLE "public"."organization_institutions" TO "service_role";



GRANT ALL ON TABLE "public"."organizations" TO "anon";
GRANT ALL ON TABLE "public"."organizations" TO "authenticated";
GRANT ALL ON TABLE "public"."organizations" TO "service_role";



GRANT ALL ON TABLE "public"."otp_attempts" TO "anon";
GRANT ALL ON TABLE "public"."otp_attempts" TO "authenticated";
GRANT ALL ON TABLE "public"."otp_attempts" TO "service_role";



GRANT ALL ON TABLE "public"."otp_codes" TO "anon";
GRANT ALL ON TABLE "public"."otp_codes" TO "authenticated";
GRANT ALL ON TABLE "public"."otp_codes" TO "service_role";



GRANT ALL ON TABLE "public"."otp_verifications" TO "anon";
GRANT ALL ON TABLE "public"."otp_verifications" TO "authenticated";
GRANT ALL ON TABLE "public"."otp_verifications" TO "service_role";



GRANT ALL ON TABLE "public"."parameter_catalog" TO "anon";
GRANT ALL ON TABLE "public"."parameter_catalog" TO "authenticated";
GRANT ALL ON TABLE "public"."parameter_catalog" TO "service_role";



GRANT ALL ON TABLE "public"."parent_student_links" TO "anon";
GRANT ALL ON TABLE "public"."parent_student_links" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_student_links" TO "service_role";



GRANT ALL ON TABLE "public"."parent_verifications" TO "anon";
GRANT ALL ON TABLE "public"."parent_verifications" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_verifications" TO "service_role";



GRANT ALL ON TABLE "public"."parents" TO "anon";
GRANT ALL ON TABLE "public"."parents" TO "authenticated";
GRANT ALL ON TABLE "public"."parents" TO "service_role";



GRANT ALL ON TABLE "public"."payment_gateways" TO "anon";
GRANT ALL ON TABLE "public"."payment_gateways" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_gateways" TO "service_role";



GRANT ALL ON TABLE "public"."payment_reconciliation" TO "anon";
GRANT ALL ON TABLE "public"."payment_reconciliation" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_reconciliation" TO "service_role";



GRANT ALL ON TABLE "public"."payment_schedules" TO "anon";
GRANT ALL ON TABLE "public"."payment_schedules" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_schedules" TO "service_role";



GRANT ALL ON TABLE "public"."payment_transactions" TO "anon";
GRANT ALL ON TABLE "public"."payment_transactions" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_transactions" TO "service_role";



GRANT ALL ON TABLE "public"."payment_webhooks" TO "anon";
GRANT ALL ON TABLE "public"."payment_webhooks" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_webhooks" TO "service_role";



GRANT ALL ON TABLE "public"."payments" TO "anon";
GRANT ALL ON TABLE "public"."payments" TO "authenticated";
GRANT ALL ON TABLE "public"."payments" TO "service_role";



GRANT ALL ON TABLE "public"."performance_metrics" TO "anon";
GRANT ALL ON TABLE "public"."performance_metrics" TO "authenticated";
GRANT ALL ON TABLE "public"."performance_metrics" TO "service_role";



GRANT ALL ON TABLE "public"."plan_builder_catalog" TO "anon";
GRANT ALL ON TABLE "public"."plan_builder_catalog" TO "authenticated";
GRANT ALL ON TABLE "public"."plan_builder_catalog" TO "service_role";



GRANT ALL ON TABLE "public"."plan_catalog" TO "anon";
GRANT ALL ON TABLE "public"."plan_catalog" TO "authenticated";
GRANT ALL ON TABLE "public"."plan_catalog" TO "service_role";



GRANT ALL ON TABLE "public"."plan_definitions" TO "anon";
GRANT ALL ON TABLE "public"."plan_definitions" TO "authenticated";
GRANT ALL ON TABLE "public"."plan_definitions" TO "service_role";



GRANT ALL ON TABLE "public"."plan_entitlements" TO "anon";
GRANT ALL ON TABLE "public"."plan_entitlements" TO "authenticated";
GRANT ALL ON TABLE "public"."plan_entitlements" TO "service_role";



GRANT ALL ON TABLE "public"."plan_features" TO "anon";
GRANT ALL ON TABLE "public"."plan_features" TO "authenticated";
GRANT ALL ON TABLE "public"."plan_features" TO "service_role";



GRANT ALL ON TABLE "public"."plan_instances" TO "anon";
GRANT ALL ON TABLE "public"."plan_instances" TO "authenticated";
GRANT ALL ON TABLE "public"."plan_instances" TO "service_role";



GRANT ALL ON TABLE "public"."plan_templates" TO "anon";
GRANT ALL ON TABLE "public"."plan_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."plan_templates" TO "service_role";



GRANT ALL ON TABLE "public"."platform_admins" TO "anon";
GRANT ALL ON TABLE "public"."platform_admins" TO "authenticated";
GRANT ALL ON TABLE "public"."platform_admins" TO "service_role";



GRANT ALL ON TABLE "public"."pricing_rules" TO "anon";
GRANT ALL ON TABLE "public"."pricing_rules" TO "authenticated";
GRANT ALL ON TABLE "public"."pricing_rules" TO "service_role";



GRANT ALL ON TABLE "public"."pricing_tiers" TO "anon";
GRANT ALL ON TABLE "public"."pricing_tiers" TO "authenticated";
GRANT ALL ON TABLE "public"."pricing_tiers" TO "service_role";



GRANT ALL ON TABLE "public"."principal_invitations" TO "anon";
GRANT ALL ON TABLE "public"."principal_invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."principal_invitations" TO "service_role";



GRANT ALL ON TABLE "public"."principal_transfer_requests" TO "anon";
GRANT ALL ON TABLE "public"."principal_transfer_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."principal_transfer_requests" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."programs" TO "anon";
GRANT ALL ON TABLE "public"."programs" TO "authenticated";
GRANT ALL ON TABLE "public"."programs" TO "service_role";



GRANT ALL ON TABLE "public"."rate_limit_configs" TO "anon";
GRANT ALL ON TABLE "public"."rate_limit_configs" TO "authenticated";
GRANT ALL ON TABLE "public"."rate_limit_configs" TO "service_role";



GRANT ALL ON TABLE "public"."rate_limit_log" TO "anon";
GRANT ALL ON TABLE "public"."rate_limit_log" TO "authenticated";
GRANT ALL ON TABLE "public"."rate_limit_log" TO "service_role";



GRANT ALL ON TABLE "public"."rate_limit_usage" TO "anon";
GRANT ALL ON TABLE "public"."rate_limit_usage" TO "authenticated";
GRANT ALL ON TABLE "public"."rate_limit_usage" TO "service_role";



GRANT ALL ON TABLE "public"."reauth_sessions" TO "anon";
GRANT ALL ON TABLE "public"."reauth_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."reauth_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."receipt_templates" TO "anon";
GRANT ALL ON TABLE "public"."receipt_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."receipt_templates" TO "service_role";



GRANT ALL ON TABLE "public"."receipts" TO "anon";
GRANT ALL ON TABLE "public"."receipts" TO "authenticated";
GRANT ALL ON TABLE "public"."receipts" TO "service_role";



GRANT ALL ON TABLE "public"."reminder_schedule" TO "anon";
GRANT ALL ON TABLE "public"."reminder_schedule" TO "authenticated";
GRANT ALL ON TABLE "public"."reminder_schedule" TO "service_role";



GRANT ALL ON TABLE "public"."report_templates" TO "anon";
GRANT ALL ON TABLE "public"."report_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."report_templates" TO "service_role";



GRANT ALL ON TABLE "public"."role_descriptions" TO "anon";
GRANT ALL ON TABLE "public"."role_descriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."role_descriptions" TO "service_role";



GRANT ALL ON TABLE "public"."role_permissions" TO "anon";
GRANT ALL ON TABLE "public"."role_permissions" TO "authenticated";
GRANT ALL ON TABLE "public"."role_permissions" TO "service_role";



GRANT ALL ON TABLE "public"."scholarships" TO "anon";
GRANT ALL ON TABLE "public"."scholarships" TO "authenticated";
GRANT ALL ON TABLE "public"."scholarships" TO "service_role";



GRANT ALL ON TABLE "public"."schools" TO "anon";
GRANT ALL ON TABLE "public"."schools" TO "authenticated";
GRANT ALL ON TABLE "public"."schools" TO "service_role";



GRANT ALL ON TABLE "public"."security_audit_log" TO "anon";
GRANT ALL ON TABLE "public"."security_audit_log" TO "authenticated";
GRANT ALL ON TABLE "public"."security_audit_log" TO "service_role";



GRANT ALL ON TABLE "public"."security_settings" TO "anon";
GRANT ALL ON TABLE "public"."security_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."security_settings" TO "service_role";



GRANT ALL ON TABLE "public"."signup_intents" TO "anon";
GRANT ALL ON TABLE "public"."signup_intents" TO "authenticated";
GRANT ALL ON TABLE "public"."signup_intents" TO "service_role";



GRANT ALL ON TABLE "public"."sms_settings" TO "anon";
GRANT ALL ON TABLE "public"."sms_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."sms_settings" TO "service_role";



GRANT ALL ON TABLE "public"."sso_settings" TO "anon";
GRANT ALL ON TABLE "public"."sso_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."sso_settings" TO "service_role";



GRANT ALL ON TABLE "public"."staff" TO "anon";
GRANT ALL ON TABLE "public"."staff" TO "authenticated";
GRANT ALL ON TABLE "public"."staff" TO "service_role";



GRANT ALL ON TABLE "public"."staff_departments" TO "anon";
GRANT ALL ON TABLE "public"."staff_departments" TO "authenticated";
GRANT ALL ON TABLE "public"."staff_departments" TO "service_role";



GRANT ALL ON TABLE "public"."staff_documents" TO "anon";
GRANT ALL ON TABLE "public"."staff_documents" TO "authenticated";
GRANT ALL ON TABLE "public"."staff_documents" TO "service_role";



GRANT ALL ON TABLE "public"."staff_qualifications" TO "anon";
GRANT ALL ON TABLE "public"."staff_qualifications" TO "authenticated";
GRANT ALL ON TABLE "public"."staff_qualifications" TO "service_role";



GRANT ALL ON TABLE "public"."stripe_settings" TO "anon";
GRANT ALL ON TABLE "public"."stripe_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."stripe_settings" TO "service_role";



GRANT ALL ON TABLE "public"."stripe_webhook_events" TO "anon";
GRANT ALL ON TABLE "public"."stripe_webhook_events" TO "authenticated";
GRANT ALL ON TABLE "public"."stripe_webhook_events" TO "service_role";



GRANT ALL ON TABLE "public"."student_attendance_summary" TO "anon";
GRANT ALL ON TABLE "public"."student_attendance_summary" TO "authenticated";
GRANT ALL ON TABLE "public"."student_attendance_summary" TO "service_role";



GRANT ALL ON TABLE "public"."student_clubs" TO "anon";
GRANT ALL ON TABLE "public"."student_clubs" TO "authenticated";
GRANT ALL ON TABLE "public"."student_clubs" TO "service_role";



GRANT ALL ON TABLE "public"."student_documents" TO "anon";
GRANT ALL ON TABLE "public"."student_documents" TO "authenticated";
GRANT ALL ON TABLE "public"."student_documents" TO "service_role";



GRANT ALL ON TABLE "public"."student_fees" TO "anon";
GRANT ALL ON TABLE "public"."student_fees" TO "authenticated";
GRANT ALL ON TABLE "public"."student_fees" TO "service_role";



GRANT ALL ON TABLE "public"."student_guardians" TO "anon";
GRANT ALL ON TABLE "public"."student_guardians" TO "authenticated";
GRANT ALL ON TABLE "public"."student_guardians" TO "service_role";



GRANT ALL ON TABLE "public"."student_hostel" TO "anon";
GRANT ALL ON TABLE "public"."student_hostel" TO "authenticated";
GRANT ALL ON TABLE "public"."student_hostel" TO "service_role";



GRANT ALL ON TABLE "public"."student_pin_verification" TO "anon";
GRANT ALL ON TABLE "public"."student_pin_verification" TO "authenticated";
GRANT ALL ON TABLE "public"."student_pin_verification" TO "service_role";



GRANT ALL ON TABLE "public"."student_scholarships" TO "anon";
GRANT ALL ON TABLE "public"."student_scholarships" TO "authenticated";
GRANT ALL ON TABLE "public"."student_scholarships" TO "service_role";



GRANT ALL ON TABLE "public"."student_transfers" TO "anon";
GRANT ALL ON TABLE "public"."student_transfers" TO "authenticated";
GRANT ALL ON TABLE "public"."student_transfers" TO "service_role";



GRANT ALL ON TABLE "public"."student_transport" TO "anon";
GRANT ALL ON TABLE "public"."student_transport" TO "authenticated";
GRANT ALL ON TABLE "public"."student_transport" TO "service_role";



GRANT ALL ON TABLE "public"."students" TO "anon";
GRANT ALL ON TABLE "public"."students" TO "authenticated";
GRANT ALL ON TABLE "public"."students" TO "service_role";



GRANT ALL ON TABLE "public"."subscription_addons" TO "anon";
GRANT ALL ON TABLE "public"."subscription_addons" TO "authenticated";
GRANT ALL ON TABLE "public"."subscription_addons" TO "service_role";



GRANT ALL ON TABLE "public"."subscription_assignments" TO "anon";
GRANT ALL ON TABLE "public"."subscription_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."subscription_assignments" TO "service_role";



GRANT ALL ON TABLE "public"."subscription_invoices" TO "anon";
GRANT ALL ON TABLE "public"."subscription_invoices" TO "authenticated";
GRANT ALL ON TABLE "public"."subscription_invoices" TO "service_role";



GRANT ALL ON TABLE "public"."subscription_line_items" TO "anon";
GRANT ALL ON TABLE "public"."subscription_line_items" TO "authenticated";
GRANT ALL ON TABLE "public"."subscription_line_items" TO "service_role";



GRANT ALL ON TABLE "public"."subscription_payments" TO "anon";
GRANT ALL ON TABLE "public"."subscription_payments" TO "authenticated";
GRANT ALL ON TABLE "public"."subscription_payments" TO "service_role";



GRANT ALL ON TABLE "public"."subscription_plans" TO "anon";
GRANT ALL ON TABLE "public"."subscription_plans" TO "authenticated";
GRANT ALL ON TABLE "public"."subscription_plans" TO "service_role";



GRANT ALL ON TABLE "public"."supported_locales" TO "anon";
GRANT ALL ON TABLE "public"."supported_locales" TO "authenticated";
GRANT ALL ON TABLE "public"."supported_locales" TO "service_role";



GRANT ALL ON TABLE "public"."system_health_metrics" TO "anon";
GRANT ALL ON TABLE "public"."system_health_metrics" TO "authenticated";
GRANT ALL ON TABLE "public"."system_health_metrics" TO "service_role";



GRANT ALL ON TABLE "public"."system_metrics" TO "anon";
GRANT ALL ON TABLE "public"."system_metrics" TO "authenticated";
GRANT ALL ON TABLE "public"."system_metrics" TO "service_role";



GRANT ALL ON TABLE "public"."system_notifications" TO "anon";
GRANT ALL ON TABLE "public"."system_notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."system_notifications" TO "service_role";



GRANT ALL ON TABLE "public"."system_settings" TO "anon";
GRANT ALL ON TABLE "public"."system_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."system_settings" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_addons" TO "anon";
GRANT ALL ON TABLE "public"."tenant_addons" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_addons" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_config" TO "anon";
GRANT ALL ON TABLE "public"."tenant_config" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_config" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_feature_flags" TO "anon";
GRANT ALL ON TABLE "public"."tenant_feature_flags" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_feature_flags" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_feature_overrides" TO "anon";
GRANT ALL ON TABLE "public"."tenant_feature_overrides" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_feature_overrides" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_plans" TO "anon";
GRANT ALL ON TABLE "public"."tenant_plans" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_plans" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_subscription" TO "anon";
GRANT ALL ON TABLE "public"."tenant_subscription" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_subscription" TO "service_role";



GRANT ALL ON TABLE "public"."tenants" TO "anon";
GRANT ALL ON TABLE "public"."tenants" TO "authenticated";
GRANT ALL ON TABLE "public"."tenants" TO "service_role";



GRANT ALL ON TABLE "public"."terms" TO "anon";
GRANT ALL ON TABLE "public"."terms" TO "authenticated";
GRANT ALL ON TABLE "public"."terms" TO "service_role";



GRANT ALL ON TABLE "public"."timetable_slots" TO "anon";
GRANT ALL ON TABLE "public"."timetable_slots" TO "authenticated";
GRANT ALL ON TABLE "public"."timetable_slots" TO "service_role";



GRANT ALL ON TABLE "public"."timetable_templates" TO "anon";
GRANT ALL ON TABLE "public"."timetable_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."timetable_templates" TO "service_role";



GRANT ALL ON TABLE "public"."translations" TO "anon";
GRANT ALL ON TABLE "public"."translations" TO "authenticated";
GRANT ALL ON TABLE "public"."translations" TO "service_role";



GRANT ALL ON TABLE "public"."transport_routes" TO "anon";
GRANT ALL ON TABLE "public"."transport_routes" TO "authenticated";
GRANT ALL ON TABLE "public"."transport_routes" TO "service_role";



GRANT ALL ON TABLE "public"."upgrade_requests" TO "anon";
GRANT ALL ON TABLE "public"."upgrade_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."upgrade_requests" TO "service_role";



GRANT ALL ON TABLE "public"."usage_counters" TO "anon";
GRANT ALL ON TABLE "public"."usage_counters" TO "authenticated";
GRANT ALL ON TABLE "public"."usage_counters" TO "service_role";



GRANT ALL ON TABLE "public"."usage_events" TO "anon";
GRANT ALL ON TABLE "public"."usage_events" TO "authenticated";
GRANT ALL ON TABLE "public"."usage_events" TO "service_role";



GRANT ALL ON TABLE "public"."usage_snapshots_daily" TO "anon";
GRANT ALL ON TABLE "public"."usage_snapshots_daily" TO "authenticated";
GRANT ALL ON TABLE "public"."usage_snapshots_daily" TO "service_role";



GRANT ALL ON TABLE "public"."user_accessibility_preferences" TO "anon";
GRANT ALL ON TABLE "public"."user_accessibility_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."user_accessibility_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."user_identity" TO "anon";
GRANT ALL ON TABLE "public"."user_identity" TO "authenticated";
GRANT ALL ON TABLE "public"."user_identity" TO "service_role";



GRANT ALL ON TABLE "public"."user_locale_preferences" TO "anon";
GRANT ALL ON TABLE "public"."user_locale_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."user_locale_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."user_mfa" TO "anon";
GRANT ALL ON TABLE "public"."user_mfa" TO "authenticated";
GRANT ALL ON TABLE "public"."user_mfa" TO "service_role";



GRANT ALL ON TABLE "public"."user_roles" TO "anon";
GRANT ALL ON TABLE "public"."user_roles" TO "authenticated";
GRANT ALL ON TABLE "public"."user_roles" TO "service_role";



GRANT ALL ON TABLE "public"."user_schools" TO "anon";
GRANT ALL ON TABLE "public"."user_schools" TO "authenticated";
GRANT ALL ON TABLE "public"."user_schools" TO "service_role";



GRANT ALL ON TABLE "public"."user_sessions" TO "anon";
GRANT ALL ON TABLE "public"."user_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."user_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."username_identities" TO "anon";
GRANT ALL ON TABLE "public"."username_identities" TO "authenticated";
GRANT ALL ON TABLE "public"."username_identities" TO "service_role";



GRANT ALL ON TABLE "public"."webhook_deliveries" TO "anon";
GRANT ALL ON TABLE "public"."webhook_deliveries" TO "authenticated";
GRANT ALL ON TABLE "public"."webhook_deliveries" TO "service_role";



GRANT ALL ON TABLE "public"."webhook_endpoints" TO "anon";
GRANT ALL ON TABLE "public"."webhook_endpoints" TO "authenticated";
GRANT ALL ON TABLE "public"."webhook_endpoints" TO "service_role";



GRANT ALL ON TABLE "public"."webhook_logs" TO "anon";
GRANT ALL ON TABLE "public"."webhook_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."webhook_logs" TO "service_role";



GRANT ALL ON TABLE "public"."whatsapp_settings" TO "anon";
GRANT ALL ON TABLE "public"."whatsapp_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."whatsapp_settings" TO "service_role";



GRANT ALL ON TABLE "public"."workflow_executions" TO "anon";
GRANT ALL ON TABLE "public"."workflow_executions" TO "authenticated";
GRANT ALL ON TABLE "public"."workflow_executions" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































drop extension if exists "pg_net";


