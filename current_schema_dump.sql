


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


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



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


CREATE TYPE "public"."assignment_reminder_type" AS ENUM (
    'before_due',
    'after_due',
    'not_started',
    'in_progress'
);


ALTER TYPE "public"."assignment_reminder_type" OWNER TO "postgres";


CREATE TYPE "public"."assignment_status" AS ENUM (
    'draft',
    'published',
    'closed',
    'archived'
);


ALTER TYPE "public"."assignment_status" OWNER TO "postgres";


CREATE TYPE "public"."assignment_type" AS ENUM (
    'homework',
    'classwork',
    'project',
    'essay',
    'presentation',
    'lab_report',
    'other'
);


ALTER TYPE "public"."assignment_type" OWNER TO "postgres";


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


CREATE TYPE "public"."submission_status" AS ENUM (
    'not_started',
    'in_progress',
    'submitted',
    'late',
    'graded',
    'returned'
);


ALTER TYPE "public"."submission_status" OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."calculate_ml_risk_features"("p_student_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  features JSONB := '{}';
  v_attendance_rate NUMERIC;
  v_grade_avg NUMERIC;
  v_assignment_completion NUMERIC;
  v_recent_trend TEXT;
  v_absences_last_30 INTEGER;
  v_grade_variance NUMERIC;
  v_intervention_count INTEGER;
  v_early_warnings INTEGER;
BEGIN
  -- Attendance rate (last 90 days)
  SELECT 
    CASE WHEN COUNT(*) > 0 
      THEN (SUM(CASE WHEN "status" = 'present' THEN 1 ELSE 0 END)::NUMERIC / COUNT(*)) * 100
      ELSE 100 
    END
  INTO v_attendance_rate
  FROM "public"."attendance_records" ar
  JOIN "public"."attendance_sessions" ats ON ar."session_id" = ats."id"
  WHERE ar."student_id" = p_student_id
    AND ats."session_date" >= CURRENT_DATE - INTERVAL '90 days';

  -- Grade average (current term)
  SELECT AVG("score")
  INTO v_grade_avg
  FROM "public"."grades" g
  WHERE g."student_id" = p_student_id;

  -- Grade variance (stability indicator)
  SELECT COALESCE(VARIANCE("score"), 0)
  INTO v_grade_variance
  FROM "public"."grades" g
  WHERE g."student_id" = p_student_id;

  -- Recent absences (last 30 days)
  SELECT COUNT(*)
  INTO v_absences_last_30
  FROM "public"."attendance_records" ar
  JOIN "public"."attendance_sessions" ats ON ar."session_id" = ats."id"
  WHERE ar."student_id" = p_student_id
    AND ar."status" = 'absent'
    AND ats."session_date" >= CURRENT_DATE - INTERVAL '30 days';

  -- Previous interventions
  SELECT COUNT(*)
  INTO v_intervention_count
  FROM "public"."student_interventions"
  WHERE "student_id" = p_student_id;

  -- Active early warnings
  SELECT COUNT(*)
  INTO v_early_warnings
  FROM "public"."early_warning_indicators"
  WHERE "student_id" = p_student_id AND "is_active" = true;

  -- Build features JSON
  features := jsonb_build_object(
    'attendance_rate_90d', COALESCE(v_attendance_rate, 100),
    'grade_average', COALESCE(v_grade_avg, 0),
    'grade_variance', COALESCE(v_grade_variance, 0),
    'absences_last_30d', COALESCE(v_absences_last_30, 0),
    'intervention_count', COALESCE(v_intervention_count, 0),
    'active_warnings', COALESCE(v_early_warnings, 0),
    'calculated_at', now()
  );

  RETURN features;
END;
$$;


ALTER FUNCTION "public"."calculate_ml_risk_features"("p_student_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."calculate_rubric_score"("p_submission_id" "uuid") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_total INTEGER;
BEGIN
    SELECT COALESCE(SUM("points_awarded"), 0)
    INTO v_total
    FROM "public"."submission_rubric_scores"
    WHERE "submission_id" = p_submission_id;
    
    RETURN v_total;
END;
$$;


ALTER FUNCTION "public"."calculate_rubric_score"("p_submission_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."calculate_student_gpa"("p_student_id" "uuid", "p_term_id" "uuid" DEFAULT NULL::"uuid", "p_gpa_type" "text" DEFAULT 'cumulative'::"text") RETURNS TABLE("gpa" numeric, "credits_attempted" numeric, "credits_earned" numeric, "quality_points" numeric, "academic_standing" "text")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_credits_attempted NUMERIC := 0;
  v_credits_earned NUMERIC := 0;
  v_quality_points NUMERIC := 0;
  v_gpa NUMERIC := 0;
  v_standing TEXT := 'good';
  v_tenant_id UUID;
BEGIN
  -- Get tenant
  SELECT s."tenant_id" INTO v_tenant_id 
  FROM "public"."students" s WHERE s."id" = p_student_id;

  -- Calculate based on type
  IF p_gpa_type = 'term' AND p_term_id IS NOT NULL THEN
    SELECT 
      COALESCE(SUM(sce."credits_attempted"), 0),
      COALESCE(SUM(sce."credits_earned"), 0),
      COALESCE(SUM(sce."grade_points" * sce."credits_attempted"), 0)
    INTO v_credits_attempted, v_credits_earned, v_quality_points
    FROM "public"."student_course_enrollments" sce
    WHERE sce."student_id" = p_student_id
      AND sce."term_id" = p_term_id
      AND sce."enrollment_status" = 'completed';
  ELSE
    -- Cumulative GPA
    SELECT 
      COALESCE(SUM(sce."credits_attempted"), 0),
      COALESCE(SUM(sce."credits_earned"), 0),
      COALESCE(SUM(sce."grade_points" * sce."credits_attempted"), 0)
    INTO v_credits_attempted, v_credits_earned, v_quality_points
    FROM "public"."student_course_enrollments" sce
    WHERE sce."student_id" = p_student_id
      AND sce."enrollment_status" = 'completed'
      AND (NOT sce."is_repeated" OR sce."id" = (
        SELECT "id" FROM "public"."student_course_enrollments" 
        WHERE "student_id" = p_student_id AND "course_id" = sce."course_id" 
        ORDER BY "completed_at" DESC LIMIT 1
      ));
  END IF;

  -- Calculate GPA
  IF v_credits_attempted > 0 THEN
    v_gpa := ROUND(v_quality_points / v_credits_attempted, 3);
  END IF;

  -- Determine standing
  IF v_gpa >= 3.8 THEN
    v_standing := 'president_list';
  ELSIF v_gpa >= 3.5 THEN
    v_standing := 'dean_list';
  ELSIF v_gpa >= 2.0 THEN
    v_standing := 'good';
  ELSIF v_gpa >= 1.5 THEN
    v_standing := 'probation';
  ELSE
    v_standing := 'suspension';
  END IF;

  -- Insert/update record
  INSERT INTO "public"."student_gpa_records" (
    "tenant_id", "student_id", "term_id", "gpa_type", 
    "gpa", "credits_attempted", "credits_earned", "quality_points", "academic_standing"
  )
  VALUES (
    v_tenant_id, p_student_id, p_term_id, p_gpa_type,
    v_gpa, v_credits_attempted, v_credits_earned, v_quality_points, v_standing
  )
  ON CONFLICT ("student_id", "term_id", "gpa_type") 
  DO UPDATE SET 
    "gpa" = EXCLUDED."gpa",
    "credits_attempted" = EXCLUDED."credits_attempted",
    "credits_earned" = EXCLUDED."credits_earned",
    "quality_points" = EXCLUDED."quality_points",
    "academic_standing" = EXCLUDED."academic_standing",
    "calculated_at" = now();

  RETURN QUERY SELECT v_gpa, v_credits_attempted, v_credits_earned, v_quality_points, v_standing;
END;
$$;


ALTER FUNCTION "public"."calculate_student_gpa"("p_student_id" "uuid", "p_term_id" "uuid", "p_gpa_type" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."calculate_student_risk_score"("p_student_id" "uuid", "p_term_id" "uuid" DEFAULT NULL::"uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_tenant_id uuid;
    v_attendance_rate numeric;
    v_consecutive_absences integer;
    v_grade_avg numeric;
    v_grade_trend numeric;
    v_missing_assignments integer;
    v_total_assignments integer;
    v_attendance_risk numeric := 0;
    v_grade_risk numeric := 0;
    v_assignment_risk numeric := 0;
    v_overall_risk numeric := 0;
    v_risk_id uuid;
    v_metrics jsonb;
BEGIN
    -- Get tenant ID
    SELECT tenant_id INTO v_tenant_id FROM public.students WHERE id = p_student_id;
    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'Student not found';
    END IF;
    
    -- Calculate attendance risk
    SELECT 
        COALESCE(
            (COUNT(*) FILTER (WHERE status = 'present') * 100.0 / NULLIF(COUNT(*), 0)),
            100
        )
    INTO v_attendance_rate
    FROM public.attendance
    WHERE student_id = p_student_id
    AND (p_term_id IS NULL OR term_id = p_term_id);
    
    -- Attendance risk: invert the rate (100% attendance = 0 risk, 50% = 50 risk)
    v_attendance_risk := GREATEST(0, 100 - v_attendance_rate);
    
    -- Check consecutive absences (last 30 days)
    WITH daily_attendance AS (
        SELECT date, status,
            ROW_NUMBER() OVER (ORDER BY date) - 
            ROW_NUMBER() OVER (PARTITION BY (status = 'absent')::int ORDER BY date) as grp
        FROM public.attendance
        WHERE student_id = p_student_id 
        AND date >= CURRENT_DATE - 30
    )
    SELECT COALESCE(MAX(consecutive), 0) INTO v_consecutive_absences
    FROM (
        SELECT COUNT(*) as consecutive
        FROM daily_attendance
        WHERE status = 'absent'
        GROUP BY grp
    ) sub;
    
    -- Add bonus risk for consecutive absences
    IF v_consecutive_absences >= 5 THEN
        v_attendance_risk := LEAST(100, v_attendance_risk + 30);
    ELSIF v_consecutive_absences >= 3 THEN
        v_attendance_risk := LEAST(100, v_attendance_risk + 15);
    END IF;
    
    -- Calculate grade risk
    SELECT COALESCE(AVG(score), 0) INTO v_grade_avg
    FROM public.grades
    WHERE student_id = p_student_id
    AND (p_term_id IS NULL OR term_id = p_term_id);
    
    -- Grade risk: low grades = high risk
    v_grade_risk := CASE 
        WHEN v_grade_avg >= 70 THEN 0
        WHEN v_grade_avg >= 50 THEN 30
        WHEN v_grade_avg >= 40 THEN 60
        ELSE 90
    END;
    
    -- Calculate assignment completion risk
    SELECT 
        COUNT(*) FILTER (WHERE s.id IS NULL OR s.status = 'missing'),
        COUNT(*)
    INTO v_missing_assignments, v_total_assignments
    FROM public.assignments a
    LEFT JOIN public.assignment_submissions s ON s.assignment_id = a.id AND s.student_id = p_student_id
    WHERE a.tenant_id = v_tenant_id
    AND a.status = 'published'
    AND a.due_date < CURRENT_TIMESTAMP;
    
    IF v_total_assignments > 0 THEN
        v_assignment_risk := (v_missing_assignments * 100.0 / v_total_assignments);
    END IF;
    
    -- Calculate overall risk (weighted average)
    v_overall_risk := (
        v_attendance_risk * 0.35 +  -- 35% weight
        v_grade_risk * 0.40 +        -- 40% weight
        v_assignment_risk * 0.25     -- 25% weight
    );
    
    -- Build metrics JSON
    v_metrics := jsonb_build_object(
        'attendance_rate', v_attendance_rate,
        'consecutive_absences', v_consecutive_absences,
        'grade_avg', v_grade_avg,
        'missing_assignments', v_missing_assignments,
        'total_assignments', v_total_assignments
    );
    
    -- Upsert risk score
    INSERT INTO public.student_risk_scores (
        tenant_id, student_id, term_id,
        attendance_risk, grade_risk, assignment_risk,
        overall_risk_score, metrics, calculated_at, updated_at
    ) VALUES (
        v_tenant_id, p_student_id, p_term_id,
        v_attendance_risk, v_grade_risk, v_assignment_risk,
        v_overall_risk, v_metrics, now(), now()
    )
    ON CONFLICT (student_id, term_id) 
    DO UPDATE SET
        attendance_risk = EXCLUDED.attendance_risk,
        grade_risk = EXCLUDED.grade_risk,
        assignment_risk = EXCLUDED.assignment_risk,
        overall_risk_score = EXCLUDED.overall_risk_score,
        metrics = EXCLUDED.metrics,
        calculated_at = EXCLUDED.calculated_at,
        updated_at = EXCLUDED.updated_at
    RETURNING id INTO v_risk_id;
    
    -- Create alert if risk is high or critical
    IF v_overall_risk >= 50 THEN
        INSERT INTO public.risk_alerts (
            tenant_id, student_id, risk_score_id,
            alert_type, severity, title, description, metrics
        ) VALUES (
            v_tenant_id, p_student_id, v_risk_id,
            'overall_risk_increase',
            CASE WHEN v_overall_risk >= 75 THEN 'critical' ELSE 'warning' END,
            CASE WHEN v_overall_risk >= 75 THEN 'Critical Risk Level' ELSE 'At-Risk Student Detected' END,
            format('Student risk score is %.1f%%. Attendance: %.1f%%, Grades: %.1f avg, Missing assignments: %s/%s',
                v_overall_risk, v_attendance_rate, v_grade_avg, v_missing_assignments, v_total_assignments),
            v_metrics
        )
        ON CONFLICT DO NOTHING;
    END IF;
    
    RETURN v_risk_id;
END;
$$;


ALTER FUNCTION "public"."calculate_student_risk_score"("p_student_id" "uuid", "p_term_id" "uuid") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."check_function_exists"("p_function_name" "text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public'
        AND p.proname = p_function_name
    );
END;
$$;


ALTER FUNCTION "public"."check_function_exists"("p_function_name" "text") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."compute_mean_scores"("p_exam_id" "uuid", "p_class_section_id" "uuid" DEFAULT NULL::"uuid") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_result json;
    v_subject_means jsonb := '[]'::jsonb;
    v_class_mean numeric;
    v_rec record;
BEGIN
    -- Calculate subject means
    FOR v_rec IN
        SELECT 
            g.subject_id,
            s.name as subject_name,
            AVG(g.score)::numeric(5,2) as mean_score,
            COUNT(DISTINCT g.student_id) as student_count
        FROM public.grades g
        JOIN public.subjects s ON g.subject_id = s.id
        WHERE g.exam_id = p_exam_id
        AND (p_class_section_id IS NULL OR g.class_section_id = p_class_section_id)
        GROUP BY g.subject_id, s.name
    LOOP
        v_subject_means := v_subject_means || jsonb_build_object(
            'subject_id', v_rec.subject_id,
            'subject_name', v_rec.subject_name,
            'mean', v_rec.mean_score,
            'students', v_rec.student_count
        );
    END LOOP;
    
    -- Calculate overall mean
    SELECT AVG(score)::numeric(5,2)
    INTO v_class_mean
    FROM public.grades
    WHERE exam_id = p_exam_id
    AND (p_class_section_id IS NULL OR class_section_id = p_class_section_id);
    
    v_result := json_build_object(
        'exam_id', p_exam_id,
        'class_section_id', p_class_section_id,
        'overall_mean', v_class_mean,
        'subject_means', v_subject_means
    );
    
    RETURN v_result;
END;
$$;


ALTER FUNCTION "public"."compute_mean_scores"("p_exam_id" "uuid", "p_class_section_id" "uuid") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."decrement_route_passengers"("p_route_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    UPDATE public.transport_routes
    SET current_passengers = GREATEST(current_passengers - 1, 0),
        updated_at = now()
    WHERE id = p_route_id;
END;
$$;


ALTER FUNCTION "public"."decrement_route_passengers"("p_route_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."detect_attendance_patterns"("p_student_id" "uuid") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_tenant_id uuid;
    v_consecutive integer;
    v_total_days integer;
    v_absent_days integer;
    v_pattern_count integer := 0;
BEGIN
    -- Get tenant ID
    SELECT tenant_id INTO v_tenant_id FROM public.students WHERE id = p_student_id;
    IF v_tenant_id IS NULL THEN
        RETURN 0;
    END IF;
    
    -- Check for consecutive absences (3+ days)
    WITH daily AS (
        SELECT date, status,
            ROW_NUMBER() OVER (ORDER BY date) - 
            ROW_NUMBER() OVER (PARTITION BY status ORDER BY date) as grp
        FROM public.attendance
        WHERE student_id = p_student_id 
        AND date >= CURRENT_DATE - 30
    ),
    consecutive AS (
        SELECT MIN(date) as start_date, MAX(date) as end_date, COUNT(*) as days
        FROM daily
        WHERE status = 'absent'
        GROUP BY grp
        HAVING COUNT(*) >= 3
    )
    INSERT INTO public.attendance_patterns (
        tenant_id, student_id, pattern_type, description,
        start_date, end_date, occurrence_count, metrics
    )
    SELECT 
        v_tenant_id, p_student_id, 'consecutive_absences',
        format('%s consecutive days absent', days),
        start_date, end_date, days,
        jsonb_build_object('days', days)
    FROM consecutive
    WHERE NOT EXISTS (
        SELECT 1 FROM public.attendance_patterns ap
        WHERE ap.student_id = p_student_id
        AND ap.pattern_type = 'consecutive_absences'
        AND ap.start_date = consecutive.start_date
    );
    
    GET DIAGNOSTICS v_pattern_count = ROW_COUNT;
    
    -- Check for chronic absenteeism (>10% absence rate in last 30 days)
    SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'absent')
    INTO v_total_days, v_absent_days
    FROM public.attendance
    WHERE student_id = p_student_id
    AND date >= CURRENT_DATE - 30;
    
    IF v_total_days > 0 AND (v_absent_days * 100.0 / v_total_days) > 10 THEN
        INSERT INTO public.attendance_patterns (
            tenant_id, student_id, pattern_type, description, metrics
        ) VALUES (
            v_tenant_id, p_student_id, 'chronic_absenteeism',
            format('%.1f%% absence rate in last 30 days', (v_absent_days * 100.0 / v_total_days)),
            jsonb_build_object('absence_rate', (v_absent_days * 100.0 / v_total_days), 'absent_days', v_absent_days, 'total_days', v_total_days)
        )
        ON CONFLICT DO NOTHING;
        
        v_pattern_count := v_pattern_count + 1;
    END IF;
    
    RETURN v_pattern_count;
END;
$$;


ALTER FUNCTION "public"."detect_attendance_patterns"("p_student_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."detect_timetable_conflicts"("p_tenant_id" "uuid") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_conflict_count integer := 0;
BEGIN
    -- Detect teacher double-bookings
    INSERT INTO public.timetable_conflicts (
        tenant_id, conflict_type, severity, description,
        timetable_entry_1_id, timetable_entry_2_id, teacher_id,
        day_of_week, start_time, end_time
    )
    SELECT 
        t1.tenant_id,
        'teacher_double_booking',
        'error',
        format('Teacher has overlapping classes: %s (%s) and %s (%s)',
            c1.name, s1.name, c2.name, s2.name),
        t1.id,
        t2.id,
        t1.teacher_id,
        t1.day_of_week,
        t1.start_time,
        t1.end_time
    FROM public.timetable t1
    JOIN public.timetable t2 ON t1.teacher_id = t2.teacher_id 
        AND t1.id < t2.id
        AND t1.day_of_week = t2.day_of_week
        AND t1.start_time < t2.end_time 
        AND t1.end_time > t2.start_time
    JOIN public.class_sections c1 ON c1.id = t1.class_id
    JOIN public.class_sections c2 ON c2.id = t2.class_id
    JOIN public.courses s1 ON s1.id = t1.subject_id
    JOIN public.courses s2 ON s2.id = t2.subject_id
    WHERE t1.tenant_id = p_tenant_id
    AND NOT EXISTS (
        SELECT 1 FROM public.timetable_conflicts tc
        WHERE tc.tenant_id = p_tenant_id
        AND tc.timetable_entry_1_id = t1.id
        AND tc.timetable_entry_2_id = t2.id
        AND tc.status = 'active'
    );
    
    GET DIAGNOSTICS v_conflict_count = ROW_COUNT;
    
    RETURN v_conflict_count;
END;
$$;


ALTER FUNCTION "public"."detect_timetable_conflicts"("p_tenant_id" "uuid") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."get_current_class"("p_student_id" "uuid") RETURNS TABLE("class_section_id" "uuid", "class_name" "text", "grade_level" "text", "academic_year_id" "uuid", "enrolled_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        e.class_section_id,
        cs.name::text AS class_name,
        cs.grade_level::text,
        cs.academic_year_id,
        e.enrolled_at
    FROM public.enrollments e
    JOIN public.class_sections cs ON e.class_section_id = cs.id
    WHERE e.student_id = p_student_id
    AND e.status = 'active'
    ORDER BY e.enrolled_at DESC
    LIMIT 1;
END;
$$;


ALTER FUNCTION "public"."get_current_class"("p_student_id" "uuid") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."get_pending_assignment_reminders"() RETURNS TABLE("rule_id" "uuid", "assignment_id" "uuid", "assignment_title" "text", "student_id" "uuid", "student_profile_id" "uuid", "student_name" "text", "parent_profile_id" "uuid", "reminder_type" "public"."assignment_reminder_type", "message_template" "text", "send_to_students" boolean, "send_to_parents" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        r."id" as rule_id,
        a."id" as assignment_id,
        a."title"::TEXT as assignment_title,
        s."id" as student_id,
        s."profile_id" as student_profile_id,
        p."full_name"::TEXT as student_name,
        psl."parent_id" as parent_profile_id,
        r."reminder_type",
        r."message_template",
        r."send_to_students",
        r."send_to_parents"
    FROM "public"."assignment_reminder_rules" r
    JOIN "public"."assignments" a ON a."id" = r."assignment_id"
    JOIN "public"."enrollments" e ON e."class_section_id" = a."class_section_id" AND e."status" = 'active'
    JOIN "public"."students" s ON s."id" = e."student_id"
    JOIN "public"."profiles" p ON p."id" = s."profile_id"
    LEFT JOIN "public"."parent_student_links" psl ON psl."student_id" = s."id"
    LEFT JOIN "public"."assignment_submissions" sub ON sub."assignment_id" = a."id" AND sub."student_id" = s."id"
    WHERE r."is_enabled" = true
    AND a."status" = 'published'
    AND (
        -- Before due reminders
        (r."reminder_type" = 'before_due' AND a."due_date" - INTERVAL '1 day' * r."days_offset" <= NOW() AND a."due_date" > NOW())
        OR
        -- After due reminders (for late)
        (r."reminder_type" = 'after_due' AND a."due_date" + INTERVAL '1 day' * r."days_offset" <= NOW() AND a."allow_late_submission" = true)
        OR
        -- Not started reminders
        (r."reminder_type" = 'not_started' AND (sub."id" IS NULL OR sub."status" = 'not_started'))
        OR
        -- In progress reminders
        (r."reminder_type" = 'in_progress' AND sub."status" = 'in_progress')
    )
    AND (sub."status" IS NULL OR sub."status" NOT IN ('submitted', 'late', 'graded'))
    AND NOT EXISTS (
        SELECT 1 FROM "public"."assignment_reminders_sent" sent
        WHERE sent."rule_id" = r."id" AND sent."student_id" = s."id"
    );
END;
$$;


ALTER FUNCTION "public"."get_pending_assignment_reminders"() OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."get_student_assignment_status"("p_assignment_id" "uuid", "p_student_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_submission RECORD;
    v_assignment RECORD;
BEGIN
    -- Get assignment details
    SELECT * INTO v_assignment FROM assignments WHERE id = p_assignment_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('error', 'Assignment not found');
    END IF;
    
    -- Get latest submission
    SELECT * INTO v_submission 
    FROM assignment_submissions 
    WHERE assignment_id = p_assignment_id AND student_id = p_student_id
    ORDER BY attempt_number DESC
    LIMIT 1;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'status', 'not_started',
            'can_submit', v_assignment.status = 'published' AND (v_assignment.due_date > now() OR v_assignment.allow_late_submission),
            'is_overdue', v_assignment.due_date < now()
        );
    END IF;
    
    RETURN jsonb_build_object(
        'status', v_submission.status,
        'submission_id', v_submission.id,
        'submitted_at', v_submission.submitted_at,
        'score', v_submission.score,
        'grade', v_submission.grade,
        'feedback', v_submission.feedback,
        'is_late', v_submission.is_late,
        'attempt_number', v_submission.attempt_number,
        'can_resubmit', v_assignment.allow_resubmission AND v_submission.status = 'returned' AND v_submission.attempt_number < v_assignment.max_resubmissions
    );
END;
$$;


ALTER FUNCTION "public"."get_student_assignment_status"("p_assignment_id" "uuid", "p_student_id" "uuid") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."grade_submission"("p_submission_id" "uuid", "p_score" numeric, "p_grade" "text" DEFAULT NULL::"text", "p_feedback" "text" DEFAULT NULL::"text", "p_return_to_student" boolean DEFAULT true) RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_grader_id uuid;
BEGIN
    v_grader_id := auth.uid();
    
    UPDATE assignment_submissions
    SET 
        score = p_score,
        grade = p_grade,
        feedback = p_feedback,
        graded_by = v_grader_id,
        graded_at = now(),
        status = CASE WHEN p_return_to_student THEN 'returned' ELSE 'graded' END,
        returned_at = CASE WHEN p_return_to_student THEN now() ELSE NULL END,
        updated_at = now()
    WHERE id = p_submission_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Submission not found');
    END IF;
    
    RETURN jsonb_build_object('success', true, 'submission_id', p_submission_id);
END;
$$;


ALTER FUNCTION "public"."grade_submission"("p_submission_id" "uuid", "p_score" numeric, "p_grade" "text", "p_feedback" "text", "p_return_to_student" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."grade_to_points"("letter_grade" "text") RETURNS numeric
    LANGUAGE "plpgsql" IMMUTABLE
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN CASE letter_grade
    WHEN 'A+' THEN 4.0
    WHEN 'A' THEN 4.0
    WHEN 'A-' THEN 3.7
    WHEN 'B+' THEN 3.3
    WHEN 'B' THEN 3.0
    WHEN 'B-' THEN 2.7
    WHEN 'C+' THEN 2.3
    WHEN 'C' THEN 2.0
    WHEN 'C-' THEN 1.7
    WHEN 'D+' THEN 1.3
    WHEN 'D' THEN 1.0
    WHEN 'D-' THEN 0.7
    WHEN 'F' THEN 0.0
    ELSE NULL
  END;
END;
$$;


ALTER FUNCTION "public"."grade_to_points"("letter_grade" "text") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."increment_route_passengers"("p_route_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    UPDATE public.transport_routes
    SET current_passengers = current_passengers + 1,
        updated_at = now()
    WHERE id = p_route_id;
END;
$$;


ALTER FUNCTION "public"."increment_route_passengers"("p_route_id" "uuid") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."log_consent_change"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD."granted" IS DISTINCT FROM NEW."granted" THEN
    INSERT INTO "public"."consent_audit_log" (
      "tenant_id", "consent_id", "action", 
      "previous_value", "new_value", "changed_by"
    )
    VALUES (
      NEW."tenant_id", NEW."id",
      CASE WHEN NEW."granted" THEN 'granted' ELSE 'revoked' END,
      OLD."granted", NEW."granted", auth.uid()
    );
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."log_consent_change"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."lookup_user_by_username"("p_username" "text") RETURNS TABLE("user_id" "uuid", "email" "text", "tenant_id" "uuid")
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        p.id AS user_id,
        p.email::text,
        p.tenant_id
    FROM public.profiles p
    WHERE LOWER(p.username) = LOWER(p_username)
    AND p.is_active = true
    LIMIT 1;
END;
$$;


ALTER FUNCTION "public"."lookup_user_by_username"("p_username" "text") OWNER TO "postgres";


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


CREATE OR REPLACE FUNCTION "public"."predict_student_risk_ml"("p_student_id" "uuid") RETURNS TABLE("risk_score" numeric, "confidence" numeric, "risk_factors" "text"[], "recommended_interventions" "text"[])
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  features JSONB;
  v_risk_score NUMERIC := 0;
  v_confidence NUMERIC := 0.8;
  v_factors TEXT[] := '{}';
  v_interventions TEXT[] := '{}';
  
  -- Feature weights (would be trained in real ML)
  w_attendance NUMERIC := 35;
  w_grades NUMERIC := 30;
  w_variance NUMERIC := 10;
  w_recent_absences NUMERIC := 15;
  w_warnings NUMERIC := 10;
BEGIN
  -- Get features
  features := "public"."calculate_ml_risk_features"(p_student_id);

  -- Calculate risk from attendance
  IF (features->>'attendance_rate_90d')::NUMERIC < 90 THEN
    v_risk_score := v_risk_score + (100 - (features->>'attendance_rate_90d')::NUMERIC) * (w_attendance / 100);
    v_factors := array_append(v_factors, 'Low attendance rate');
    v_interventions := array_append(v_interventions, 'attendance_plan');
  END IF;

  -- Calculate risk from grades
  IF (features->>'grade_average')::NUMERIC < 50 THEN
    v_risk_score := v_risk_score + (50 - (features->>'grade_average')::NUMERIC) * (w_grades / 50);
    v_factors := array_append(v_factors, 'Below average grades');
    v_interventions := array_append(v_interventions, 'tutoring');
  END IF;

  -- Risk from grade instability
  IF (features->>'grade_variance')::NUMERIC > 200 THEN
    v_risk_score := v_risk_score + 10;
    v_factors := array_append(v_factors, 'Inconsistent performance');
    v_interventions := array_append(v_interventions, 'academic_support');
  END IF;

  -- Risk from recent absences
  IF (features->>'absences_last_30d')::INTEGER >= 5 THEN
    v_risk_score := v_risk_score + (features->>'absences_last_30d')::INTEGER * 2;
    v_factors := array_append(v_factors, 'Recent absence pattern');
    v_interventions := array_append(v_interventions, 'parent_meeting');
  END IF;

  -- Risk from active warnings
  v_risk_score := v_risk_score + (features->>'active_warnings')::INTEGER * 5;
  IF (features->>'active_warnings')::INTEGER > 0 THEN
    v_factors := array_append(v_factors, 'Active early warnings');
    v_interventions := array_append(v_interventions, 'counseling');
  END IF;

  -- Adjust confidence based on data availability
  IF (features->>'grade_average')::NUMERIC = 0 THEN
    v_confidence := v_confidence - 0.2; -- Less data = less confidence
  END IF;

  -- Cap risk score
  v_risk_score := LEAST(100, GREATEST(0, v_risk_score));

  RETURN QUERY SELECT v_risk_score, v_confidence, v_factors, v_interventions;
END;
$$;


ALTER FUNCTION "public"."predict_student_risk_ml"("p_student_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."process_fee_reminders"() RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_rule RECORD;
    v_invoice RECORD;
    v_reminder_count integer := 0;
    v_result jsonb := '{"processed": 0, "sent": 0, "errors": []}'::jsonb;
BEGIN
    -- Loop through active reminder rules
    FOR v_rule IN 
        SELECT r.*, t.name as tenant_name
        FROM public.fee_reminder_rules r
        JOIN public.tenants t ON t.id = r.tenant_id
        WHERE r.is_active = true
        AND (r.last_run_at IS NULL OR r.last_run_at < now() - interval '1 day')
    LOOP
        -- Find invoices matching this rule's criteria
        FOR v_invoice IN
            SELECT 
                i.*,
                s.id as student_id,
                s.first_name || ' ' || s.last_name as student_name,
                p.id as parent_id,
                p.email as parent_email,
                p.phone as parent_phone
            FROM public.invoices i
            JOIN public.students s ON s.id = i.student_id
            LEFT JOIN public.profiles p ON p.id = s.parent_id
            WHERE i.tenant_id = v_rule.tenant_id
            AND i.status IN ('pending', 'partial', 'overdue')
            AND (i.total_amount - COALESCE(i.paid_amount, 0)) >= v_rule.min_amount_due
            AND (
                (v_rule.trigger_type = 'days_before_due' AND i.due_date = CURRENT_DATE + v_rule.trigger_days)
                OR (v_rule.trigger_type = 'days_after_due' AND i.due_date = CURRENT_DATE - v_rule.trigger_days)
                OR (v_rule.trigger_type = 'on_due_date' AND i.due_date = CURRENT_DATE)
            )
            -- Don't send duplicate reminders for same rule/invoice/day
            AND NOT EXISTS (
                SELECT 1 FROM public.fee_reminder_logs l
                WHERE l.rule_id = v_rule.id
                AND l.invoice_id = i.id
                AND l.created_at::date = CURRENT_DATE
            )
        LOOP
            -- Create reminder log entry (actual sending handled by Edge Function webhook)
            INSERT INTO public.fee_reminder_logs (
                tenant_id, rule_id, invoice_id, student_id, 
                recipient_user_id, channel, recipient_contact, status
            )
            SELECT
                v_rule.tenant_id,
                v_rule.id,
                v_invoice.id,
                v_invoice.student_id,
                v_invoice.parent_id,
                unnest(v_rule.channel),
                CASE 
                    WHEN unnest(v_rule.channel) = 'email' THEN v_invoice.parent_email
                    ELSE v_invoice.parent_phone
                END,
                'pending';
            
            v_reminder_count := v_reminder_count + 1;
        END LOOP;
        
        -- Update last_run_at for the rule
        UPDATE public.fee_reminder_rules 
        SET last_run_at = now() 
        WHERE id = v_rule.id;
    END LOOP;
    
    v_result := jsonb_build_object(
        'processed', v_reminder_count,
        'timestamp', now()
    );
    
    RETURN v_result;
END;
$$;


ALTER FUNCTION "public"."process_fee_reminders"() OWNER TO "postgres";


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
    SET "search_path" TO 'public'
    AS $$
BEGIN
    DELETE FROM public.import_locks
    WHERE entity_type = p_entity_type
    AND tenant_id = p_tenant_id
    AND locked_by = p_user_id;
    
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


CREATE OR REPLACE FUNCTION "public"."setup_school_admin"("p_user_id" "uuid", "p_school_name" "text", "p_school_type" "text" DEFAULT 'secondary'::"text", "p_country" "text" DEFAULT 'KE'::"text", "p_curriculum" "text" DEFAULT 'CBC'::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_tenant_id uuid;
    v_result json;
BEGIN
    -- Create tenant
    INSERT INTO public.tenants (name, type, is_active, settings)
    VALUES (p_school_name, 'standalone', true, jsonb_build_object(
        'school_type', p_school_type,
        'country', p_country,
        'curriculum', p_curriculum
    ))
    RETURNING id INTO v_tenant_id;
    
    -- Update profile
    UPDATE public.profiles
    SET 
        tenant_id = v_tenant_id,
        role = 'admin',
        is_active = true
    WHERE id = p_user_id;
    
    -- Create user role
    INSERT INTO public.user_roles (user_id, tenant_id, role)
    VALUES (p_user_id, v_tenant_id, 'admin')
    ON CONFLICT (user_id, tenant_id, role) DO NOTHING;
    
    v_result := json_build_object(
        'success', true,
        'tenant_id', v_tenant_id,
        'message', 'School admin setup complete'
    );
    
    RETURN v_result;
END;
$$;


ALTER FUNCTION "public"."setup_school_admin"("p_user_id" "uuid", "p_school_name" "text", "p_school_type" "text", "p_country" "text", "p_curriculum" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."submit_assignment"("p_assignment_id" "uuid", "p_student_id" "uuid", "p_text_content" "text" DEFAULT NULL::"text", "p_notes" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_assignment RECORD;
    v_submission_id uuid;
    v_is_late boolean;
    v_late_minutes integer;
    v_tenant_id uuid;
BEGIN
    -- Get assignment
    SELECT * INTO v_assignment FROM assignments WHERE id = p_assignment_id;
    
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'Assignment not found');
    END IF;
    
    IF v_assignment.status != 'published' THEN
        RETURN jsonb_build_object('success', false, 'error', 'Assignment is not open for submissions');
    END IF;
    
    -- Check if past due
    v_is_late := now() > v_assignment.due_date;
    v_late_minutes := CASE WHEN v_is_late 
        THEN EXTRACT(EPOCH FROM (now() - v_assignment.due_date)) / 60 
        ELSE 0 END::integer;
    
    -- Check if can submit late
    IF v_is_late AND NOT v_assignment.allow_late_submission THEN
        RETURN jsonb_build_object('success', false, 'error', 'Late submissions are not allowed');
    END IF;
    
    -- Check if past close date
    IF v_assignment.close_date IS NOT NULL AND now() > v_assignment.close_date THEN
        RETURN jsonb_build_object('success', false, 'error', 'Assignment is closed');
    END IF;
    
    -- Get tenant_id
    SELECT tenant_id INTO v_tenant_id FROM students WHERE id = p_student_id;
    
    -- Create or update submission
    INSERT INTO assignment_submissions (
        tenant_id, assignment_id, student_id, text_content, submission_notes,
        status, submitted_at, is_late, late_minutes, started_at
    )
    VALUES (
        v_tenant_id, p_assignment_id, p_student_id, p_text_content, p_notes,
        CASE WHEN v_is_late THEN 'late' ELSE 'submitted' END,
        now(), v_is_late, v_late_minutes, now()
    )
    ON CONFLICT (assignment_id, student_id, attempt_number)
    DO UPDATE SET
        text_content = EXCLUDED.text_content,
        submission_notes = EXCLUDED.submission_notes,
        status = EXCLUDED.status,
        submitted_at = now(),
        is_late = EXCLUDED.is_late,
        late_minutes = EXCLUDED.late_minutes,
        updated_at = now()
    RETURNING id INTO v_submission_id;
    
    RETURN jsonb_build_object(
        'success', true,
        'submission_id', v_submission_id,
        'is_late', v_is_late,
        'late_minutes', v_late_minutes
    );
END;
$$;


ALTER FUNCTION "public"."submit_assignment"("p_assignment_id" "uuid", "p_student_id" "uuid", "p_text_content" "text", "p_notes" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."track_usage"("p_tenant_id" "uuid", "p_feature_key" "text", "p_increment" integer DEFAULT 1) RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_current_usage integer;
    v_limit integer;
BEGIN
    -- Get current usage
    SELECT COALESCE(current_usage, 0), COALESCE(usage_limit, -1)
    INTO v_current_usage, v_limit
    FROM public.tenant_usage
    WHERE tenant_id = p_tenant_id AND feature_key = p_feature_key;
    
    -- Create or update usage record
    INSERT INTO public.tenant_usage (tenant_id, feature_key, current_usage, updated_at)
    VALUES (p_tenant_id, p_feature_key, p_increment, now())
    ON CONFLICT (tenant_id, feature_key)
    DO UPDATE SET 
        current_usage = tenant_usage.current_usage + p_increment,
        updated_at = now();
    
    RETURN json_build_object(
        'success', true,
        'current_usage', COALESCE(v_current_usage, 0) + p_increment,
        'limit', v_limit
    );
END;
$$;


ALTER FUNCTION "public"."track_usage"("p_tenant_id" "uuid", "p_feature_key" "text", "p_increment" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_whatsapp_delivery_status"("p_external_message_id" "text", "p_status" "text", "p_error_message" "text" DEFAULT NULL::"text") RETURNS boolean
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    -- Update notifications table
    UPDATE public.notifications
    SET 
        delivery_status = p_status,
        delivered_at = CASE WHEN p_status IN ('delivered', 'read') THEN now() ELSE delivered_at END,
        read_at = CASE WHEN p_status = 'read' THEN now() ELSE read_at END,
        failed_reason = p_error_message
    WHERE external_message_id = p_external_message_id;
    
    -- Update fee reminder logs
    UPDATE public.fee_reminder_logs
    SET 
        status = p_status,
        delivered_at = CASE WHEN p_status IN ('delivered', 'read') THEN now() ELSE delivered_at END,
        read_at = CASE WHEN p_status = 'read' THEN now() ELSE read_at END,
        error_message = p_error_message
    WHERE external_message_id = p_external_message_id;
    
    RETURN FOUND;
END;
$$;


ALTER FUNCTION "public"."update_whatsapp_delivery_status"("p_external_message_id" "text", "p_status" "text", "p_error_message" "text") OWNER TO "postgres";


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
    SET "search_path" TO 'public'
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


CREATE OR REPLACE FUNCTION "public"."verify_username_password"("p_username" "text", "p_password_hash" "text") RETURNS TABLE("user_id" "uuid", "email" "text", "verified" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    -- Note: In production, password should be verified using auth.users
    -- This is a placeholder that returns the user if found
    RETURN QUERY
    SELECT 
        p.id AS user_id,
        p.email::text,
        true AS verified
    FROM public.profiles p
    WHERE LOWER(p.username) = LOWER(p_username)
    AND p.is_active = true
    LIMIT 1;
END;
$$;


ALTER FUNCTION "public"."verify_username_password"("p_username" "text", "p_password_hash" "text") OWNER TO "postgres";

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


CREATE TABLE IF NOT EXISTS "public"."ai_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "provider" "text" DEFAULT 'openai'::"text" NOT NULL,
    "api_key_encrypted" "text",
    "model" "text" DEFAULT 'gpt-4'::"text",
    "max_tokens" integer DEFAULT 2048,
    "temperature" numeric(3,2) DEFAULT 0.7,
    "features_enabled" "jsonb" DEFAULT '{"translations": true, "homework_generation": true, "message_suggestions": true}'::"jsonb",
    "monthly_limit" integer DEFAULT 1000,
    "current_usage" integer DEFAULT 0,
    "usage_reset_at" timestamp with time zone,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "ai_settings_provider_check" CHECK (("provider" = ANY (ARRAY['openai'::"text", 'gemini'::"text", 'anthropic'::"text", 'local'::"text"])))
);


ALTER TABLE "public"."ai_settings" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."assignment_files" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "assignment_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_type" "text",
    "file_size" bigint,
    "storage_path" "text" NOT NULL,
    "file_url" "text",
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."assignment_files" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."assignment_reminder_rules" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "assignment_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "reminder_type" "public"."assignment_reminder_type" NOT NULL,
    "days_offset" integer NOT NULL,
    "send_to_students" boolean DEFAULT true,
    "send_to_parents" boolean DEFAULT false,
    "message_template" "text",
    "is_enabled" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."assignment_reminder_rules" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."assignment_reminders_sent" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "rule_id" "uuid" NOT NULL,
    "recipient_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "sent_at" timestamp with time zone DEFAULT "now"(),
    "channel" character varying(20) DEFAULT 'notification'::character varying
);


ALTER TABLE "public"."assignment_reminders_sent" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."assignment_submissions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "assignment_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "text_content" "text",
    "submission_notes" "text",
    "status" "public"."submission_status" DEFAULT 'not_started'::"public"."submission_status" NOT NULL,
    "attempt_number" integer DEFAULT 1,
    "started_at" timestamp with time zone,
    "submitted_at" timestamp with time zone,
    "is_late" boolean DEFAULT false,
    "late_minutes" integer DEFAULT 0,
    "score" numeric,
    "grade" "text",
    "feedback" "text",
    "graded_by" "uuid",
    "graded_at" timestamp with time zone,
    "returned_at" timestamp with time zone,
    "previous_submission_id" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."assignment_submissions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."assignments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid" NOT NULL,
    "course_id" "uuid" NOT NULL,
    "class_section_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "instructions" "text",
    "assignment_type" "public"."assignment_type" DEFAULT 'homework'::"public"."assignment_type" NOT NULL,
    "assigned_date" "date" DEFAULT CURRENT_DATE NOT NULL,
    "due_date" timestamp with time zone NOT NULL,
    "close_date" timestamp with time zone,
    "total_points" numeric DEFAULT 100,
    "passing_points" numeric DEFAULT 40,
    "weight" numeric DEFAULT 1,
    "allow_late_submission" boolean DEFAULT true,
    "late_penalty_percent" numeric DEFAULT 0,
    "max_late_days" integer DEFAULT 7,
    "allow_resubmission" boolean DEFAULT false,
    "max_resubmissions" integer DEFAULT 1,
    "require_file_upload" boolean DEFAULT false,
    "require_text_entry" boolean DEFAULT false,
    "allowed_file_types" "text"[] DEFAULT ARRAY['pdf'::"text", 'doc'::"text", 'docx'::"text", 'jpg'::"text", 'jpeg'::"text", 'png'::"text"],
    "max_file_size_mb" integer DEFAULT 10,
    "max_files" integer DEFAULT 5,
    "status" "public"."assignment_status" DEFAULT 'draft'::"public"."assignment_status" NOT NULL,
    "published_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "rubric_id" "uuid"
);


ALTER TABLE "public"."assignments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."attendance_patterns" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "pattern_type" "text" NOT NULL,
    "description" "text",
    "start_date" "date",
    "end_date" "date",
    "occurrence_count" integer DEFAULT 1,
    "metrics" "jsonb" DEFAULT '{}'::"jsonb",
    "is_active" boolean DEFAULT true,
    "parent_notified" boolean DEFAULT false,
    "parent_notified_at" timestamp with time zone,
    "detected_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "attendance_patterns_pattern_type_check" CHECK (("pattern_type" = ANY (ARRAY['consecutive_absences'::"text", 'frequent_monday_absences'::"text", 'frequent_friday_absences'::"text", 'chronic_absenteeism'::"text", 'improving_attendance'::"text", 'declining_attendance'::"text"])))
);


ALTER TABLE "public"."attendance_patterns" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."consent_audit_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "consent_id" "uuid" NOT NULL,
    "action" "text" NOT NULL,
    "changed_by" "uuid",
    "previous_value" boolean,
    "new_value" boolean,
    "ip_address" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "consent_audit_log_action_check" CHECK (("action" = ANY (ARRAY['granted'::"text", 'revoked'::"text", 'updated'::"text"])))
);


ALTER TABLE "public"."consent_audit_log" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."conversation_messages" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "sender_id" "uuid" NOT NULL,
    "message" "text" NOT NULL,
    "attachments" "jsonb" DEFAULT '[]'::"jsonb",
    "is_read" boolean DEFAULT false,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."conversation_messages" OWNER TO "postgres";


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
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "storage_path" "text",
    "is_published" boolean DEFAULT false,
    "class_section_id" "uuid",
    "subject_id" "uuid"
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
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "credit_hours" numeric(4,2) DEFAULT 0,
    "course_level" "text",
    "is_elective" boolean DEFAULT false,
    "prerequisites" "uuid"[] DEFAULT '{}'::"uuid"[],
    "corequisites" "uuid"[] DEFAULT '{}'::"uuid"[],
    CONSTRAINT "courses_course_level_check" CHECK (("course_level" = ANY (ARRAY['100'::"text", '200'::"text", '300'::"text", '400'::"text", '500'::"text", '600'::"text"])))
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


CREATE TABLE IF NOT EXISTS "public"."early_warning_indicators" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "indicator_type" "text" NOT NULL,
    "severity" "text" NOT NULL,
    "detected_at" timestamp with time zone DEFAULT "now"(),
    "details" "jsonb" DEFAULT '{}'::"jsonb",
    "is_active" boolean DEFAULT true,
    "resolved_at" timestamp with time zone,
    "resolution_notes" "text",
    CONSTRAINT "early_warning_indicators_indicator_type_check" CHECK (("indicator_type" = ANY (ARRAY['attendance_decline'::"text", 'grade_drop'::"text", 'assignment_missing'::"text", 'behavioral_incident'::"text", 'engagement_low'::"text", 'social_isolation'::"text", 'family_change'::"text", 'health_issue'::"text"]))),
    CONSTRAINT "early_warning_indicators_severity_check" CHECK (("severity" = ANY (ARRAY['low'::"text", 'medium'::"text", 'high'::"text", 'critical'::"text"])))
);


ALTER TABLE "public"."early_warning_indicators" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."email_otps" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "email" "text" NOT NULL,
    "otp" "text" NOT NULL,
    "purpose" "text" DEFAULT 'verification'::"text",
    "expires_at" timestamp with time zone NOT NULL,
    "verified" boolean DEFAULT false,
    "verified_at" timestamp with time zone,
    "attempts" integer DEFAULT 0,
    "max_attempts" integer DEFAULT 5,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."email_otps" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."expense_approvals" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "expense_id" "uuid",
    "amount" numeric NOT NULL,
    "description" "text",
    "category" "text",
    "requested_by" "uuid",
    "approved_by" "uuid",
    "status" "text" DEFAULT 'pending'::"text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "expense_approvals_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."expense_approvals" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."fee_reminder_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "rule_id" "uuid" NOT NULL,
    "invoice_id" "uuid",
    "student_id" "uuid",
    "recipient_user_id" "uuid",
    "channel" "text" NOT NULL,
    "recipient_contact" "text",
    "message_content" "text",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "external_message_id" "text",
    "error_message" "text",
    "sent_at" timestamp with time zone,
    "delivered_at" timestamp with time zone,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "fee_reminder_logs_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'sent'::"text", 'delivered'::"text", 'failed'::"text", 'read'::"text"])))
);


ALTER TABLE "public"."fee_reminder_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."fee_reminder_rules" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "trigger_type" "text" NOT NULL,
    "trigger_days" integer DEFAULT 0 NOT NULL,
    "channel" "text"[] DEFAULT ARRAY['email'::"text"] NOT NULL,
    "template_id" "uuid",
    "min_amount_due" numeric(12,2) DEFAULT 0,
    "fee_category_ids" "uuid"[],
    "is_active" boolean DEFAULT true,
    "last_run_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "fee_reminder_rules_trigger_type_check" CHECK (("trigger_type" = ANY (ARRAY['days_before_due'::"text", 'days_after_due'::"text", 'on_due_date'::"text"])))
);


ALTER TABLE "public"."fee_reminder_rules" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."grade_trends" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "subject_id" "uuid",
    "term_id" "uuid",
    "assessment_date" "date" NOT NULL,
    "assessment_type" "text",
    "score" numeric(5,2) NOT NULL,
    "max_score" numeric(5,2) DEFAULT 100,
    "percentage" numeric(5,2) GENERATED ALWAYS AS (
CASE
    WHEN ("max_score" > (0)::numeric) THEN (("score" / "max_score") * (100)::numeric)
    ELSE (0)::numeric
END) STORED,
    "running_average" numeric(5,2),
    "trend_direction" "text",
    "trend_percentage" numeric(5,2),
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."grade_trends" OWNER TO "postgres";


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
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "created_by" "uuid" NOT NULL,
    "name" character varying(200) NOT NULL,
    "description" "text",
    "max_points" integer DEFAULT 100 NOT NULL,
    "is_template" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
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


CREATE TABLE IF NOT EXISTS "public"."impersonation_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "impersonator_id" "uuid" NOT NULL,
    "impersonated_id" "uuid" NOT NULL,
    "reason" "text",
    "started_at" timestamp with time zone DEFAULT "now"(),
    "ended_at" timestamp with time zone,
    "ip_address" "text",
    "user_agent" "text",
    "actions_performed" "jsonb" DEFAULT '[]'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."impersonation_logs" OWNER TO "postgres";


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
    "locked_by" "uuid" NOT NULL,
    "locked_at" timestamp with time zone DEFAULT "now"(),
    "expires_at" timestamp with time zone DEFAULT ("now"() + '00:30:00'::interval)
);


ALTER TABLE "public"."import_locks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."import_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid",
    "type" "text" NOT NULL,
    "total_rows" integer DEFAULT 0,
    "created" integer DEFAULT 0,
    "updated" integer DEFAULT 0,
    "failed" integer DEFAULT 0,
    "errors" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."import_logs" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."inventory_items" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "item_name" "text" NOT NULL,
    "item_code" "text",
    "category" "text",
    "quantity" integer DEFAULT 0,
    "unit" "text",
    "unit_price" numeric DEFAULT 0,
    "reorder_level" integer DEFAULT 10,
    "location" "text",
    "supplier" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."inventory_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."invitations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "email" "text" NOT NULL,
    "role" "text" NOT NULL,
    "token" "text" NOT NULL,
    "invited_by" "uuid",
    "metadata" "jsonb",
    "status" "text" DEFAULT 'pending'::"text",
    "accepted_at" timestamp with time zone,
    "accepted_by" "uuid",
    "expires_at" timestamp with time zone NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "invitations_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'accepted'::"text", 'expired'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."invitations" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."leave_requests" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "leave_type" "text" DEFAULT 'annual'::"text" NOT NULL,
    "start_date" "date" NOT NULL,
    "end_date" "date" NOT NULL,
    "reason" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "approved_by" "uuid",
    "approved_at" timestamp with time zone,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "leave_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."leave_requests" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."materials" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "title" "text" NOT NULL,
    "description" "text",
    "file_path" "text",
    "file_type" "text",
    "file_size" bigint,
    "is_shared" boolean DEFAULT false,
    "shared_with" "uuid"[] DEFAULT '{}'::"uuid"[],
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."materials" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."message_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "category" "text" NOT NULL,
    "subject" "text",
    "body" "text" NOT NULL,
    "body_html" "text",
    "variables" "text"[] DEFAULT ARRAY[]::"text"[],
    "channel" "text"[] DEFAULT ARRAY['email'::"text"],
    "language" "text" DEFAULT 'en'::"text",
    "is_default" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "message_templates_category_check" CHECK (("category" = ANY (ARRAY['fee_reminder'::"text", 'attendance'::"text", 'grade_release'::"text", 'general'::"text", 'emergency'::"text"])))
);


ALTER TABLE "public"."message_templates" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."mtn_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "subscription_key" "text",
    "api_user_id" "text",
    "api_key" "text",
    "environment" "text" DEFAULT 'sandbox'::"text",
    "callback_url" "text",
    "is_active" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."mtn_settings" OWNER TO "postgres";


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
    "user_id" "uuid" NOT NULL,
    "tenant_id" "uuid",
    "type" "text" NOT NULL,
    "title" "text" NOT NULL,
    "message" "text",
    "data" "jsonb",
    "is_read" boolean DEFAULT false,
    "read_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."offline_pack_downloads" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "pack_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "device_info" "jsonb",
    "downloaded_at" timestamp with time zone DEFAULT "now"(),
    "sync_status" "text" DEFAULT 'pending'::"text",
    "last_synced_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "offline_pack_downloads_sync_status_check" CHECK (("sync_status" = ANY (ARRAY['pending'::"text", 'synced'::"text", 'error'::"text"])))
);


ALTER TABLE "public"."offline_pack_downloads" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."parent_student_relationships" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "parent_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "relationship_type" "text" DEFAULT 'guardian'::"text",
    "is_primary" boolean DEFAULT false,
    "status" "text" DEFAULT 'active'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."parent_student_relationships" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."parent_teacher_conversations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "parent_id" "uuid" NOT NULL,
    "teacher_id" "uuid" NOT NULL,
    "student_id" "uuid",
    "subject_id" "uuid",
    "subject_line" "text",
    "status" "text" DEFAULT 'open'::"text" NOT NULL,
    "last_message_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "parent_teacher_conversations_status_check" CHECK (("status" = ANY (ARRAY['open'::"text", 'closed'::"text", 'archived'::"text"])))
);


ALTER TABLE "public"."parent_teacher_conversations" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."parental_consents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "parent_id" "uuid" NOT NULL,
    "consent_type" "text" NOT NULL,
    "granted" boolean DEFAULT false NOT NULL,
    "granted_at" timestamp with time zone,
    "revoked_at" timestamp with time zone,
    "ip_address" "text",
    "user_agent" "text",
    "document_version" "text" DEFAULT '1.0'::"text" NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "parental_consents_consent_type_check" CHECK (("consent_type" = ANY (ARRAY['data_processing'::"text", 'photo_video'::"text", 'medical_emergency'::"text", 'field_trips'::"text", 'communication'::"text", 'third_party_services'::"text"])))
);


ALTER TABLE "public"."parental_consents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."parents" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "profile_id" "uuid",
    "tenant_id" "uuid" NOT NULL,
    "occupation" "text",
    "employer" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."parents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."payment_gateway_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "gateway_type" "text" NOT NULL,
    "is_active" boolean DEFAULT false,
    "is_primary" boolean DEFAULT false,
    "settings" "jsonb" DEFAULT '{}'::"jsonb",
    "test_mode" boolean DEFAULT true,
    "webhook_url" "text",
    "webhook_secret" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."payment_gateway_settings" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."payment_plans" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "invoice_id" "uuid",
    "total_amount" numeric NOT NULL,
    "installment_amount" numeric NOT NULL,
    "frequency" "text" DEFAULT 'monthly'::"text",
    "start_date" "date" NOT NULL,
    "num_installments" integer NOT NULL,
    "installments_paid" integer DEFAULT 0,
    "status" "text" DEFAULT 'active'::"text",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "payment_plans_frequency_check" CHECK (("frequency" = ANY (ARRAY['weekly'::"text", 'biweekly'::"text", 'monthly'::"text"]))),
    CONSTRAINT "payment_plans_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'completed'::"text", 'defaulted'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."payment_plans" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."platform_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "setting_key" "text" NOT NULL,
    "setting_value" "jsonb",
    "description" "text",
    "is_public" boolean DEFAULT false,
    "updated_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."platform_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."policy_template_distributions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "template_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "distributed_by" "uuid",
    "applied" boolean DEFAULT false,
    "applied_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."policy_template_distributions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."policy_templates" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "organization_id" "uuid",
    "template_type" "text",
    "name" "text",
    "description" "text",
    "template_data" "jsonb" DEFAULT '{}'::"jsonb",
    "policy_type" "text",
    "policy_key" "text",
    "policy_value" "jsonb",
    "is_active" boolean DEFAULT true,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."policy_templates" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."program_credit_requirements" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "program_name" "text" NOT NULL,
    "school_type" "text" NOT NULL,
    "total_credits_required" numeric(5,2) NOT NULL,
    "core_credits_required" numeric(5,2) NOT NULL,
    "elective_credits_required" numeric(5,2) NOT NULL,
    "min_gpa_required" numeric(3,2) DEFAULT 2.0,
    "max_duration_years" integer DEFAULT 4,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "program_credit_requirements_school_type_check" CHECK (("school_type" = ANY (ARRAY['tvet'::"text", 'university'::"text", 'polytechnic'::"text"])))
);


ALTER TABLE "public"."program_credit_requirements" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."pwa_installations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid",
    "tenant_id" "uuid" NOT NULL,
    "device_info" "jsonb",
    "install_source" "text" DEFAULT 'browser'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."pwa_installations" OWNER TO "postgres";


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
    "description" "text",
    "report_type" "text" NOT NULL,
    "data_sources" "text"[] DEFAULT ARRAY['students'::"text"] NOT NULL,
    "columns" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "filters" "jsonb" DEFAULT '{}'::"jsonb",
    "grouping" "jsonb" DEFAULT '[]'::"jsonb",
    "sorting" "jsonb" DEFAULT '[]'::"jsonb",
    "export_formats" "text"[] DEFAULT ARRAY['pdf'::"text", 'excel'::"text"],
    "is_public" boolean DEFAULT false,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "report_templates_report_type_check" CHECK (("report_type" = ANY (ARRAY['attendance'::"text", 'grades'::"text", 'fees'::"text", 'students'::"text", 'custom'::"text"])))
);


ALTER TABLE "public"."report_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."resource_permissions" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "resource_id" "uuid" NOT NULL,
    "permission_type" "text" NOT NULL,
    "target_type" "text" NOT NULL,
    "target_id" "uuid",
    "granted_by" "uuid",
    "expires_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "resource_permissions_permission_type_check" CHECK (("permission_type" = ANY (ARRAY['view'::"text", 'download'::"text", 'borrow'::"text"]))),
    CONSTRAINT "resource_permissions_target_type_check" CHECK (("target_type" = ANY (ARRAY['all'::"text", 'class'::"text", 'grade'::"text", 'department'::"text", 'user'::"text"])))
);


ALTER TABLE "public"."resource_permissions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."resource_usage_log" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "resource_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "action" "text" NOT NULL,
    "device_info" "jsonb",
    "ip_address" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "resource_usage_log_action_check" CHECK (("action" = ANY (ARRAY['view'::"text", 'download'::"text", 'borrow'::"text", 'return'::"text", 'reserve'::"text"])))
);


ALTER TABLE "public"."resource_usage_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."risk_alerts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "risk_score_id" "uuid",
    "alert_type" "text" NOT NULL,
    "severity" "text" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "metrics" "jsonb" DEFAULT '{}'::"jsonb",
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "acknowledged_by" "uuid",
    "acknowledged_at" timestamp with time zone,
    "resolved_by" "uuid",
    "resolved_at" timestamp with time zone,
    "resolution_notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "risk_alerts_alert_type_check" CHECK (("alert_type" = ANY (ARRAY['attendance_pattern'::"text", 'grade_drop'::"text", 'missing_assignments'::"text", 'chronic_absenteeism'::"text", 'overall_risk_increase'::"text"]))),
    CONSTRAINT "risk_alerts_severity_check" CHECK (("severity" = ANY (ARRAY['info'::"text", 'warning'::"text", 'critical'::"text"]))),
    CONSTRAINT "risk_alerts_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'acknowledged'::"text", 'resolved'::"text", 'dismissed'::"text"])))
);


ALTER TABLE "public"."risk_alerts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."risk_prediction_history" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "prediction_date" "date" NOT NULL,
    "predicted_risk_score" numeric(5,2) NOT NULL,
    "actual_outcome" "text",
    "model_version" "text" DEFAULT 'v1.0'::"text",
    "features_used" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "confidence_score" numeric(4,3),
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "risk_prediction_history_actual_outcome_check" CHECK (("actual_outcome" = ANY (ARRAY['improved'::"text", 'declined'::"text", 'stable'::"text", 'dropped_out'::"text", 'intervention_success'::"text"])))
);


ALTER TABLE "public"."risk_prediction_history" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."role_assignment_audit" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "action" "text" NOT NULL,
    "old_role" "text",
    "new_role" "text",
    "performed_by" "uuid",
    "reason" "text",
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."role_assignment_audit" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."role_context" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "department_id" "uuid",
    "title" "text",
    "is_acting" boolean DEFAULT false NOT NULL,
    "effective_from" timestamp with time zone DEFAULT "now"() NOT NULL,
    "effective_to" timestamp with time zone,
    "reports_to" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."role_context" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."route_stops" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "route_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "address" "text",
    "latitude" numeric(10,8),
    "longitude" numeric(11,8),
    "pickup_time" time without time zone,
    "dropoff_time" time without time zone,
    "stop_order" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."route_stops" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rubric_criteria" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "rubric_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" character varying(200) NOT NULL,
    "description" "text",
    "points" integer NOT NULL,
    "sort_order" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."rubric_criteria" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."rubric_levels" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "criteria_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" character varying(100) NOT NULL,
    "description" "text",
    "points" integer NOT NULL,
    "sort_order" integer DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."rubric_levels" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."schedule_slots" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "class_section_id" "uuid",
    "course_id" "uuid",
    "teacher_id" "uuid",
    "day_of_week" integer NOT NULL,
    "start_time" time without time zone NOT NULL,
    "end_time" time without time zone NOT NULL,
    "room" "text",
    "is_recurring" boolean DEFAULT true,
    "effective_from" "date",
    "effective_until" "date",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "schedule_slots_day_of_week_check" CHECK ((("day_of_week" >= 0) AND ("day_of_week" <= 6)))
);


ALTER TABLE "public"."schedule_slots" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."seasonal_risk_factors" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "factor_name" "text" NOT NULL,
    "month_start" integer NOT NULL,
    "month_end" integer NOT NULL,
    "risk_multiplier" numeric(3,2) DEFAULT 1.0,
    "affected_indicators" "text"[],
    "description" "text",
    "is_active" boolean DEFAULT true,
    CONSTRAINT "seasonal_risk_factors_month_end_check" CHECK ((("month_end" >= 1) AND ("month_end" <= 12))),
    CONSTRAINT "seasonal_risk_factors_month_start_check" CHECK ((("month_start" >= 1) AND ("month_start" <= 12)))
);


ALTER TABLE "public"."seasonal_risk_factors" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."sensitive_action_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "action_type" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "text",
    "last_reauth_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "reauth_method" "text" DEFAULT 'password'::"text" NOT NULL,
    "ip_address" "inet",
    "user_agent" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."sensitive_action_log" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."sms_logs" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid",
    "phone_number" "text" NOT NULL,
    "message" "text",
    "status" "text" DEFAULT 'pending'::"text",
    "provider" "text",
    "external_id" "text",
    "error" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."sms_logs" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."staff_assignments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "class_section_id" "uuid",
    "is_homeroom_teacher" boolean DEFAULT false NOT NULL,
    "subject_code" "text",
    "effective_from" timestamp with time zone DEFAULT "now"() NOT NULL,
    "effective_to" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."staff_assignments" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."student_course_enrollments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "course_id" "uuid" NOT NULL,
    "academic_year_id" "uuid" NOT NULL,
    "term_id" "uuid" NOT NULL,
    "enrollment_status" "text" DEFAULT 'enrolled'::"text" NOT NULL,
    "grade_points" numeric(3,2),
    "letter_grade" "text",
    "credits_earned" numeric(4,2) DEFAULT 0,
    "credits_attempted" numeric(4,2) DEFAULT 0,
    "is_repeated" boolean DEFAULT false,
    "enrolled_at" timestamp with time zone DEFAULT "now"(),
    "completed_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "student_course_enrollments_enrollment_status_check" CHECK (("enrollment_status" = ANY (ARRAY['enrolled'::"text", 'dropped'::"text", 'completed'::"text", 'failed'::"text", 'withdrawn'::"text", 'incomplete'::"text"])))
);


ALTER TABLE "public"."student_course_enrollments" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."student_gpa_records" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "term_id" "uuid",
    "academic_year_id" "uuid",
    "gpa_type" "text" NOT NULL,
    "gpa" numeric(4,3) NOT NULL,
    "credits_attempted" numeric(6,2) NOT NULL,
    "credits_earned" numeric(6,2) NOT NULL,
    "quality_points" numeric(8,2) NOT NULL,
    "academic_standing" "text" DEFAULT 'good'::"text",
    "calculated_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "student_gpa_records_academic_standing_check" CHECK (("academic_standing" = ANY (ARRAY['good'::"text", 'probation'::"text", 'suspension'::"text", 'dean_list'::"text", 'president_list'::"text"]))),
    CONSTRAINT "student_gpa_records_gpa_type_check" CHECK (("gpa_type" = ANY (ARRAY['term'::"text", 'cumulative'::"text", 'major'::"text"])))
);


ALTER TABLE "public"."student_gpa_records" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."student_interventions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "risk_alert_id" "uuid",
    "intervention_type" "text" NOT NULL,
    "description" "text",
    "assigned_to" "uuid",
    "started_at" timestamp with time zone DEFAULT "now"(),
    "completed_at" timestamp with time zone,
    "outcome" "text",
    "outcome_notes" "text",
    "follow_up_date" "date",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "student_interventions_intervention_type_check" CHECK (("intervention_type" = ANY (ARRAY['counseling'::"text", 'tutoring'::"text", 'parent_meeting'::"text", 'attendance_plan'::"text", 'academic_support'::"text", 'behavioral_contract'::"text", 'peer_mentoring'::"text", 'other'::"text"]))),
    CONSTRAINT "student_interventions_outcome_check" CHECK (("outcome" = ANY (ARRAY['success'::"text", 'partial'::"text", 'failed'::"text", 'ongoing'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."student_interventions" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."student_risk_scores" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "academic_year_id" "uuid",
    "term_id" "uuid",
    "attendance_risk" numeric(5,2) DEFAULT 0,
    "grade_risk" numeric(5,2) DEFAULT 0,
    "assignment_risk" numeric(5,2) DEFAULT 0,
    "behavior_risk" numeric(5,2) DEFAULT 0,
    "overall_risk_score" numeric(5,2) DEFAULT 0,
    "risk_level" "text" GENERATED ALWAYS AS (
CASE
    WHEN ("overall_risk_score" >= (75)::numeric) THEN 'critical'::"text"
    WHEN ("overall_risk_score" >= (50)::numeric) THEN 'high'::"text"
    WHEN ("overall_risk_score" >= (25)::numeric) THEN 'moderate'::"text"
    ELSE 'low'::"text"
END) STORED,
    "metrics" "jsonb" DEFAULT '{}'::"jsonb",
    "calculated_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."student_risk_scores" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."student_subject_enrollment" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "uuid" NOT NULL,
    "subject_code" "text",
    "subject_catalog_id" "uuid",
    "tenant_id" "uuid" NOT NULL,
    "optional_group_id" "uuid",
    "enrolled_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "withdrawn_at" timestamp with time zone,
    "changed_by" "uuid",
    "change_reason" "text",
    "locked" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."student_subject_enrollment" OWNER TO "postgres";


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
    "pickup_stop_id" "uuid",
    "dropoff_stop_id" "uuid",
    "uses_morning" boolean DEFAULT true,
    "uses_afternoon" boolean DEFAULT true,
    "start_date" "date" DEFAULT CURRENT_DATE,
    "end_date" "date",
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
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


CREATE TABLE IF NOT EXISTS "public"."subject_catalog" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "subject_code" "text" NOT NULL,
    "name" "text" NOT NULL,
    "department_id" "uuid",
    "is_core" boolean DEFAULT false,
    "optional_group_id" "uuid",
    "applicable_levels" "text"[] DEFAULT '{}'::"text"[],
    "weighting" numeric DEFAULT 1,
    "credits" integer,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subject_catalog" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."subject_option_groups" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "min_selections" integer DEFAULT 1,
    "max_selections" integer DEFAULT 3,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."subject_option_groups" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."submission_files" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "submission_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_type" "text",
    "file_size" bigint,
    "storage_path" "text" NOT NULL,
    "file_url" "text",
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."submission_files" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."submission_rubric_scores" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "submission_id" "uuid" NOT NULL,
    "criteria_id" "uuid" NOT NULL,
    "level_id" "uuid",
    "tenant_id" "uuid" NOT NULL,
    "points_awarded" integer NOT NULL,
    "feedback" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."submission_rubric_scores" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."substitute_assignments" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "original_teacher_id" "uuid" NOT NULL,
    "substitute_teacher_id" "uuid" NOT NULL,
    "class_id" "uuid",
    "subject_id" "uuid",
    "start_date" "date" NOT NULL,
    "end_date" "date" NOT NULL,
    "reason" "text",
    "notify_students" boolean DEFAULT true,
    "notify_parents" boolean DEFAULT false,
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "approved_by" "uuid",
    "approved_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "substitute_assignments_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'active'::"text", 'completed'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."substitute_assignments" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."tenant_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "session_settings" "jsonb" DEFAULT '{"timeout_minutes": 60, "max_concurrent_sessions": 5, "force_logout_on_password_change": true}'::"jsonb",
    "security_settings" "jsonb" DEFAULT '{"ip_whitelist": [], "require_2fa_admin": false, "password_min_length": 8}'::"jsonb",
    "notification_settings" "jsonb" DEFAULT '{"sms_enabled": true, "push_enabled": true, "email_enabled": true}'::"jsonb",
    "branding_settings" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tenant_settings" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."tenant_usage" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "feature_key" "text" NOT NULL,
    "current_usage" integer DEFAULT 0,
    "usage_limit" integer DEFAULT '-1'::integer,
    "period_start" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tenant_usage" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."tenants_registry" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "subdomain" "text",
    "custom_domain" "text",
    "is_active" boolean DEFAULT true,
    "dns_verified" boolean DEFAULT false,
    "ssl_provisioned" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."tenants_registry" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."timetable_conflicts" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "conflict_type" "text" NOT NULL,
    "severity" "text" DEFAULT 'warning'::"text" NOT NULL,
    "description" "text" NOT NULL,
    "timetable_entry_1_id" "uuid",
    "timetable_entry_2_id" "uuid",
    "teacher_id" "uuid",
    "room_id" "uuid",
    "day_of_week" integer,
    "start_time" time without time zone,
    "end_time" time without time zone,
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "resolved_by" "uuid",
    "resolved_at" timestamp with time zone,
    "resolution_notes" "text",
    "detected_at" timestamp with time zone DEFAULT "now"(),
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "timetable_conflicts_conflict_type_check" CHECK (("conflict_type" = ANY (ARRAY['teacher_double_booking'::"text", 'room_conflict'::"text", 'class_overlap'::"text"]))),
    CONSTRAINT "timetable_conflicts_severity_check" CHECK (("severity" = ANY (ARRAY['info'::"text", 'warning'::"text", 'error'::"text"]))),
    CONSTRAINT "timetable_conflicts_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'resolved'::"text", 'ignored'::"text"])))
);


ALTER TABLE "public"."timetable_conflicts" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."transcript_requests" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "student_id" "uuid" NOT NULL,
    "requested_by" "uuid" NOT NULL,
    "transcript_type" "text" NOT NULL,
    "purpose" "text",
    "recipient_name" "text",
    "recipient_address" "text",
    "delivery_method" "text",
    "copies_requested" integer DEFAULT 1,
    "status" "text" DEFAULT 'pending'::"text",
    "fee_amount" numeric(10,2) DEFAULT 0,
    "fee_paid" boolean DEFAULT false,
    "processed_at" timestamp with time zone,
    "delivered_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "transcript_requests_delivery_method_check" CHECK (("delivery_method" = ANY (ARRAY['email'::"text", 'mail'::"text", 'pickup'::"text"]))),
    CONSTRAINT "transcript_requests_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'processing'::"text", 'ready'::"text", 'delivered'::"text", 'cancelled'::"text"]))),
    CONSTRAINT "transcript_requests_transcript_type_check" CHECK (("transcript_type" = ANY (ARRAY['official'::"text", 'unofficial'::"text", 'sealed'::"text"])))
);


ALTER TABLE "public"."transcript_requests" OWNER TO "postgres";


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
    "name" "text" NOT NULL,
    "description" "text",
    "vehicle_number" "text",
    "driver_name" "text",
    "driver_phone" "text",
    "conductor_name" "text",
    "conductor_phone" "text",
    "capacity" integer DEFAULT 30,
    "current_passengers" integer DEFAULT 0,
    "monthly_fee" numeric(12,2) DEFAULT 0,
    "is_active" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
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


CREATE TABLE IF NOT EXISTS "public"."user_2fa" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "enabled" boolean DEFAULT false,
    "secret" "text",
    "backup_codes" "text"[],
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."user_2fa" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."user_invitations" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "school_id" "uuid",
    "email" "text" NOT NULL,
    "full_name" "text",
    "role" "text" NOT NULL,
    "token" "text",
    "invited_by" "uuid",
    "status" "text" DEFAULT 'pending'::"text",
    "accepted_at" timestamp with time zone,
    "expires_at" timestamp with time zone DEFAULT ("now"() + '7 days'::interval),
    "metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "user_invitations_status_check" CHECK (("status" = ANY (ARRAY['pending'::"text", 'accepted'::"text", 'expired'::"text", 'cancelled'::"text"])))
);


ALTER TABLE "public"."user_invitations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_invitations_v2" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "invited_by" "uuid",
    "username" "text" NOT NULL,
    "display_name" "text" NOT NULL,
    "email" "text",
    "phone" "text",
    "role" "text" NOT NULL,
    "department_id" "uuid",
    "class_id" "uuid",
    "invitation_token" "text" NOT NULL,
    "temp_password_hash" "text",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "accepted_at" timestamp with time zone,
    "tenant_note" "text",
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_invitations_v2" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."user_security_settings" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "two_factor_enabled" boolean DEFAULT false,
    "two_factor_method" "text",
    "backup_codes" "text"[],
    "recovery_email" "text",
    "recovery_phone" "text",
    "password_last_changed" timestamp with time zone,
    "login_notifications" boolean DEFAULT true,
    "session_timeout_minutes" integer DEFAULT 60,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "user_security_settings_two_factor_method_check" CHECK (("two_factor_method" = ANY (ARRAY['sms'::"text", 'email'::"text", 'authenticator'::"text"])))
);


ALTER TABLE "public"."user_security_settings" OWNER TO "postgres";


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


CREATE TABLE IF NOT EXISTS "public"."webauthn_challenges" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid",
    "challenge" "text" NOT NULL,
    "type" "text" NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "temp_challenge" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "webauthn_challenges_type_check" CHECK (("type" = ANY (ARRAY['registration'::"text", 'authentication'::"text"])))
);


ALTER TABLE "public"."webauthn_challenges" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."webauthn_credentials" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "credential_id" "text" NOT NULL,
    "public_key" "text" NOT NULL,
    "name" "text" DEFAULT 'Passkey'::"text",
    "counter" integer DEFAULT 0,
    "last_used_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."webauthn_credentials" OWNER TO "postgres";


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
    "provider" "text" NOT NULL,
    "event_type" "text" NOT NULL,
    "event_id" "text",
    "payload" "jsonb",
    "processed_at" timestamp with time zone DEFAULT "now"(),
    "status" "text" DEFAULT 'processed'::"text"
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



ALTER TABLE ONLY "public"."ai_settings"
    ADD CONSTRAINT "ai_settings_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."assignment_files"
    ADD CONSTRAINT "assignment_files_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."assignment_reminder_rules"
    ADD CONSTRAINT "assignment_reminder_rules_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."assignment_reminders_sent"
    ADD CONSTRAINT "assignment_reminders_sent_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."assignment_reminders_sent"
    ADD CONSTRAINT "assignment_reminders_sent_rule_id_recipient_id_student_id_key" UNIQUE ("rule_id", "recipient_id", "student_id");



ALTER TABLE ONLY "public"."assignment_submissions"
    ADD CONSTRAINT "assignment_submissions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."assignment_submissions"
    ADD CONSTRAINT "assignment_submissions_unique" UNIQUE ("assignment_id", "student_id", "attempt_number");



ALTER TABLE ONLY "public"."assignments"
    ADD CONSTRAINT "assignments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."attendance_patterns"
    ADD CONSTRAINT "attendance_patterns_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."consent_audit_log"
    ADD CONSTRAINT "consent_audit_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."consents"
    ADD CONSTRAINT "consents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."contract_overrides"
    ADD CONSTRAINT "contract_overrides_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."conversation_messages"
    ADD CONSTRAINT "conversation_messages_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."early_warning_indicators"
    ADD CONSTRAINT "early_warning_indicators_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."email_otps"
    ADD CONSTRAINT "email_otps_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."expense_approvals"
    ADD CONSTRAINT "expense_approvals_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."fee_reminder_logs"
    ADD CONSTRAINT "fee_reminder_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."fee_reminder_rules"
    ADD CONSTRAINT "fee_reminder_rules_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."grade_trends"
    ADD CONSTRAINT "grade_trends_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."impersonation_logs"
    ADD CONSTRAINT "impersonation_logs_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."import_logs"
    ADD CONSTRAINT "import_logs_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."inventory_items"
    ADD CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invitations"
    ADD CONSTRAINT "invitations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invitations"
    ADD CONSTRAINT "invitations_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."invoice_items"
    ADD CONSTRAINT "invoice_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invoice_templates"
    ADD CONSTRAINT "invoice_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "invoices_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."leave_requests"
    ADD CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_books"
    ADD CONSTRAINT "library_books_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_checkouts"
    ADD CONSTRAINT "library_checkouts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_transactions"
    ADD CONSTRAINT "library_transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."materials"
    ADD CONSTRAINT "materials_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."message_templates"
    ADD CONSTRAINT "message_templates_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."mtn_settings"
    ADD CONSTRAINT "mtn_settings_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."offline_pack_downloads"
    ADD CONSTRAINT "offline_pack_downloads_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."parent_student_relationships"
    ADD CONSTRAINT "parent_student_relationships_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parent_teacher_conversations"
    ADD CONSTRAINT "parent_teacher_conversations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parent_verifications"
    ADD CONSTRAINT "parent_verifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parental_consents"
    ADD CONSTRAINT "parental_consents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."parental_consents"
    ADD CONSTRAINT "parental_consents_student_id_parent_id_consent_type_key" UNIQUE ("student_id", "parent_id", "consent_type");



ALTER TABLE ONLY "public"."parents"
    ADD CONSTRAINT "parents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_gateway_settings"
    ADD CONSTRAINT "payment_gateway_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_gateways"
    ADD CONSTRAINT "payment_gateways_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."payment_plans"
    ADD CONSTRAINT "payment_plans_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."platform_settings"
    ADD CONSTRAINT "platform_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."platform_settings"
    ADD CONSTRAINT "platform_settings_setting_key_key" UNIQUE ("setting_key");



ALTER TABLE ONLY "public"."policy_template_distributions"
    ADD CONSTRAINT "policy_template_distributions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."policy_templates"
    ADD CONSTRAINT "policy_templates_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."program_credit_requirements"
    ADD CONSTRAINT "program_credit_requirements_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."programs"
    ADD CONSTRAINT "programs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pwa_installations"
    ADD CONSTRAINT "pwa_installations_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."resource_permissions"
    ADD CONSTRAINT "resource_permissions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."resource_usage_log"
    ADD CONSTRAINT "resource_usage_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."risk_alerts"
    ADD CONSTRAINT "risk_alerts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."risk_prediction_history"
    ADD CONSTRAINT "risk_prediction_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_assignment_audit"
    ADD CONSTRAINT "role_assignment_audit_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_context"
    ADD CONSTRAINT "role_context_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_descriptions"
    ADD CONSTRAINT "role_descriptions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_descriptions"
    ADD CONSTRAINT "role_descriptions_role_key" UNIQUE ("role");



ALTER TABLE ONLY "public"."role_permissions"
    ADD CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."role_permissions"
    ADD CONSTRAINT "role_permissions_role_resource_action_key" UNIQUE ("role", "resource", "action");



ALTER TABLE ONLY "public"."route_stops"
    ADD CONSTRAINT "route_stops_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rubric_criteria"
    ADD CONSTRAINT "rubric_criteria_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."rubric_levels"
    ADD CONSTRAINT "rubric_levels_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."schedule_slots"
    ADD CONSTRAINT "schedule_slots_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."scholarships"
    ADD CONSTRAINT "scholarships_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."schools"
    ADD CONSTRAINT "schools_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."seasonal_risk_factors"
    ADD CONSTRAINT "seasonal_risk_factors_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."security_audit_log"
    ADD CONSTRAINT "security_audit_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."security_settings"
    ADD CONSTRAINT "security_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."security_settings"
    ADD CONSTRAINT "security_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."sensitive_action_log"
    ADD CONSTRAINT "sensitive_action_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."signup_intents"
    ADD CONSTRAINT "signup_intents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sms_logs"
    ADD CONSTRAINT "sms_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sms_settings"
    ADD CONSTRAINT "sms_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sms_settings"
    ADD CONSTRAINT "sms_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."sso_settings"
    ADD CONSTRAINT "sso_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sso_settings"
    ADD CONSTRAINT "sso_settings_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."staff_assignments"
    ADD CONSTRAINT "staff_assignments_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."student_course_enrollments"
    ADD CONSTRAINT "student_course_enrollments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_course_enrollments"
    ADD CONSTRAINT "student_course_enrollments_student_id_course_id_term_id_key" UNIQUE ("student_id", "course_id", "term_id");



ALTER TABLE ONLY "public"."student_documents"
    ADD CONSTRAINT "student_documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_fees"
    ADD CONSTRAINT "student_fees_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_gpa_records"
    ADD CONSTRAINT "student_gpa_records_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_guardians"
    ADD CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_guardians"
    ADD CONSTRAINT "student_guardians_student_id_guardian_id_key" UNIQUE ("student_id", "guardian_id");



ALTER TABLE ONLY "public"."student_hostel"
    ADD CONSTRAINT "student_hostel_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_interventions"
    ADD CONSTRAINT "student_interventions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_pin_verification"
    ADD CONSTRAINT "student_pin_verification_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_pin_verification"
    ADD CONSTRAINT "student_pin_verification_student_id_key" UNIQUE ("student_id");



ALTER TABLE ONLY "public"."student_risk_scores"
    ADD CONSTRAINT "student_risk_scores_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_scholarships"
    ADD CONSTRAINT "student_scholarships_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_subject_enrollment"
    ADD CONSTRAINT "student_subject_enrollment_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_transfers"
    ADD CONSTRAINT "student_transfers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "student_transport_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_tenant_id_admission_number_key" UNIQUE ("tenant_id", "admission_number");



ALTER TABLE ONLY "public"."subject_catalog"
    ADD CONSTRAINT "subject_catalog_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."subject_option_groups"
    ADD CONSTRAINT "subject_option_groups_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."submission_files"
    ADD CONSTRAINT "submission_files_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."submission_rubric_scores"
    ADD CONSTRAINT "submission_rubric_scores_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."submission_rubric_scores"
    ADD CONSTRAINT "submission_rubric_scores_submission_id_criteria_id_key" UNIQUE ("submission_id", "criteria_id");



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



ALTER TABLE ONLY "public"."substitute_assignments"
    ADD CONSTRAINT "substitute_assignments_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."tenant_settings"
    ADD CONSTRAINT "tenant_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_subscription"
    ADD CONSTRAINT "tenant_subscription_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenant_subscription"
    ADD CONSTRAINT "tenant_subscription_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."tenant_usage"
    ADD CONSTRAINT "tenant_usage_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "tenants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenants_registry"
    ADD CONSTRAINT "tenants_registry_custom_domain_key" UNIQUE ("custom_domain");



ALTER TABLE ONLY "public"."tenants_registry"
    ADD CONSTRAINT "tenants_registry_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenants_registry"
    ADD CONSTRAINT "tenants_registry_subdomain_key" UNIQUE ("subdomain");



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "tenants_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."timetable_conflicts"
    ADD CONSTRAINT "timetable_conflicts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."timetable_slots"
    ADD CONSTRAINT "timetable_slots_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."timetable_templates"
    ADD CONSTRAINT "timetable_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."transcript_requests"
    ADD CONSTRAINT "transcript_requests_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."translations"
    ADD CONSTRAINT "translations_locale_namespace_key_tenant_id_key" UNIQUE ("locale", "namespace", "key", "tenant_id");



ALTER TABLE ONLY "public"."translations"
    ADD CONSTRAINT "translations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."transport_routes"
    ADD CONSTRAINT "transport_routes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_settings"
    ADD CONSTRAINT "unique_ai_settings_tenant" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."payment_gateway_settings"
    ADD CONSTRAINT "unique_gateway_tenant" UNIQUE ("tenant_id", "gateway_type");



ALTER TABLE ONLY "public"."import_locks"
    ADD CONSTRAINT "unique_import_lock" UNIQUE ("tenant_id", "entity_type");



ALTER TABLE ONLY "public"."mtn_settings"
    ADD CONSTRAINT "unique_mtn_settings_tenant" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."parent_student_relationships"
    ADD CONSTRAINT "unique_parent_student" UNIQUE ("parent_id", "student_id");



ALTER TABLE ONLY "public"."resource_permissions"
    ADD CONSTRAINT "unique_resource_permission" UNIQUE ("resource_id", "target_type", "target_id", "permission_type");



ALTER TABLE ONLY "public"."student_risk_scores"
    ADD CONSTRAINT "unique_student_term_risk" UNIQUE ("student_id", "term_id");



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "unique_student_transport" UNIQUE ("student_id", "route_id");



ALTER TABLE ONLY "public"."subject_catalog"
    ADD CONSTRAINT "unique_subject_code_tenant" UNIQUE ("tenant_id", "subject_code");



ALTER TABLE ONLY "public"."policy_template_distributions"
    ADD CONSTRAINT "unique_template_distribution" UNIQUE ("template_id", "tenant_id");



ALTER TABLE ONLY "public"."report_templates"
    ADD CONSTRAINT "unique_tenant_report_name" UNIQUE ("tenant_id", "name");



ALTER TABLE ONLY "public"."transport_routes"
    ADD CONSTRAINT "unique_tenant_route_name" UNIQUE ("tenant_id", "name");



ALTER TABLE ONLY "public"."fee_reminder_rules"
    ADD CONSTRAINT "unique_tenant_rule_name" UNIQUE ("tenant_id", "name");



ALTER TABLE ONLY "public"."tenant_settings"
    ADD CONSTRAINT "unique_tenant_settings" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."message_templates"
    ADD CONSTRAINT "unique_tenant_template_name" UNIQUE ("tenant_id", "name", "language");



ALTER TABLE ONLY "public"."tenant_usage"
    ADD CONSTRAINT "unique_tenant_usage" UNIQUE ("tenant_id", "feature_key");



ALTER TABLE ONLY "public"."user_2fa"
    ADD CONSTRAINT "unique_user_2fa" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."pwa_installations"
    ADD CONSTRAINT "unique_user_pwa" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."user_security_settings"
    ADD CONSTRAINT "unique_user_security_settings" UNIQUE ("user_id");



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



ALTER TABLE ONLY "public"."user_2fa"
    ADD CONSTRAINT "user_2fa_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."user_invitations"
    ADD CONSTRAINT "user_invitations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_invitations"
    ADD CONSTRAINT "user_invitations_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."user_invitations_v2"
    ADD CONSTRAINT "user_invitations_v2_invitation_token_key" UNIQUE ("invitation_token");



ALTER TABLE ONLY "public"."user_invitations_v2"
    ADD CONSTRAINT "user_invitations_v2_pkey" PRIMARY KEY ("id");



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



ALTER TABLE ONLY "public"."user_security_settings"
    ADD CONSTRAINT "user_security_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."username_identities"
    ADD CONSTRAINT "username_identities_canonical_username_key" UNIQUE ("canonical_username");



ALTER TABLE ONLY "public"."username_identities"
    ADD CONSTRAINT "username_identities_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."username_identities"
    ADD CONSTRAINT "username_identities_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."webauthn_challenges"
    ADD CONSTRAINT "webauthn_challenges_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."webauthn_credentials"
    ADD CONSTRAINT "webauthn_credentials_credential_id_key" UNIQUE ("credential_id");



ALTER TABLE ONLY "public"."webauthn_credentials"
    ADD CONSTRAINT "webauthn_credentials_pkey" PRIMARY KEY ("id");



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



CREATE INDEX "idx_ai_settings_tenant" ON "public"."ai_settings" USING "btree" ("tenant_id");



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



CREATE INDEX "idx_assignment_files_assignment" ON "public"."assignment_files" USING "btree" ("assignment_id");



CREATE INDEX "idx_assignment_files_tenant" ON "public"."assignment_files" USING "btree" ("tenant_id");



CREATE INDEX "idx_assignment_reminder_rules_assignment" ON "public"."assignment_reminder_rules" USING "btree" ("assignment_id");



CREATE INDEX "idx_assignment_reminder_rules_enabled" ON "public"."assignment_reminder_rules" USING "btree" ("is_enabled") WHERE ("is_enabled" = true);



CREATE INDEX "idx_assignments_class_section" ON "public"."assignments" USING "btree" ("class_section_id");



CREATE INDEX "idx_assignments_course" ON "public"."assignments" USING "btree" ("course_id");



CREATE INDEX "idx_assignments_created_by" ON "public"."assignments" USING "btree" ("created_by");



CREATE INDEX "idx_assignments_due_date" ON "public"."assignments" USING "btree" ("due_date");



CREATE INDEX "idx_assignments_school" ON "public"."assignments" USING "btree" ("school_id");



CREATE INDEX "idx_assignments_status" ON "public"."assignments" USING "btree" ("status");



CREATE INDEX "idx_assignments_tenant" ON "public"."assignments" USING "btree" ("tenant_id");



CREATE INDEX "idx_assignments_term" ON "public"."assignments" USING "btree" ("term_id");



CREATE INDEX "idx_attendance_patterns_active" ON "public"."attendance_patterns" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_attendance_patterns_student" ON "public"."attendance_patterns" USING "btree" ("student_id");



CREATE INDEX "idx_attendance_patterns_tenant" ON "public"."attendance_patterns" USING "btree" ("tenant_id");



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



CREATE INDEX "idx_consent_audit_consent" ON "public"."consent_audit_log" USING "btree" ("consent_id");



CREATE INDEX "idx_consents_user_id" ON "public"."consents" USING "btree" ("user_id");



CREATE INDEX "idx_contract_overrides_tenant_id" ON "public"."contract_overrides" USING "btree" ("tenant_id");



CREATE INDEX "idx_conversation_messages_conv" ON "public"."conversation_messages" USING "btree" ("conversation_id");



CREATE INDEX "idx_conversations_parent" ON "public"."parent_teacher_conversations" USING "btree" ("parent_id");



CREATE INDEX "idx_conversations_teacher" ON "public"."parent_teacher_conversations" USING "btree" ("teacher_id");



CREATE INDEX "idx_course_enrollments_student" ON "public"."student_course_enrollments" USING "btree" ("student_id");



CREATE INDEX "idx_course_enrollments_term" ON "public"."student_course_enrollments" USING "btree" ("term_id");



CREATE INDEX "idx_course_materials_class" ON "public"."course_materials" USING "btree" ("class_section_id");



CREATE INDEX "idx_course_materials_created_by" ON "public"."course_materials" USING "btree" ("created_by");



CREATE INDEX "idx_course_materials_tenant" ON "public"."course_materials" USING "btree" ("tenant_id");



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



CREATE INDEX "idx_email_otps_email" ON "public"."email_otps" USING "btree" ("email");



CREATE INDEX "idx_email_otps_expires_at" ON "public"."email_otps" USING "btree" ("expires_at");



CREATE INDEX "idx_email_otps_otp" ON "public"."email_otps" USING "btree" ("otp");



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



CREATE INDEX "idx_expense_approvals_status" ON "public"."expense_approvals" USING "btree" ("status");



CREATE INDEX "idx_expense_approvals_tenant" ON "public"."expense_approvals" USING "btree" ("tenant_id");



CREATE INDEX "idx_expense_categories_parent_id" ON "public"."expense_categories" USING "btree" ("parent_id");



CREATE INDEX "idx_expense_categories_tenant_id" ON "public"."expense_categories" USING "btree" ("tenant_id");



CREATE INDEX "idx_expenses_created_by" ON "public"."expenses" USING "btree" ("created_by");



CREATE INDEX "idx_expenses_school_id" ON "public"."expenses" USING "btree" ("school_id");



CREATE INDEX "idx_expenses_tenant_id" ON "public"."expenses" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_profiles_tenant_id" ON "public"."fee_profiles" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_reminder_logs_created" ON "public"."fee_reminder_logs" USING "btree" ("created_at");



CREATE INDEX "idx_fee_reminder_logs_rule" ON "public"."fee_reminder_logs" USING "btree" ("rule_id");



CREATE INDEX "idx_fee_reminder_logs_status" ON "public"."fee_reminder_logs" USING "btree" ("status");



CREATE INDEX "idx_fee_reminder_logs_tenant" ON "public"."fee_reminder_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_reminder_rules_active" ON "public"."fee_reminder_rules" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_fee_reminder_rules_tenant" ON "public"."fee_reminder_rules" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_structures_school_id" ON "public"."fee_structures" USING "btree" ("school_id");



CREATE INDEX "idx_fee_structures_tenant_id" ON "public"."fee_structures" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_types_tenant_id" ON "public"."fee_types" USING "btree" ("tenant_id");



CREATE INDEX "idx_fee_waivers_student_id" ON "public"."fee_waivers" USING "btree" ("student_id");



CREATE INDEX "idx_fee_waivers_tenant_id" ON "public"."fee_waivers" USING "btree" ("tenant_id");



CREATE INDEX "idx_gpa_records_student" ON "public"."student_gpa_records" USING "btree" ("student_id");



CREATE INDEX "idx_grade_audits_changed_by" ON "public"."grade_audits" USING "btree" ("changed_by");



CREATE INDEX "idx_grade_audits_grade_id" ON "public"."grade_audits" USING "btree" ("grade_id");



CREATE INDEX "idx_grade_audits_tenant_id" ON "public"."grade_audits" USING "btree" ("tenant_id");



CREATE INDEX "idx_grade_distribution_class_section_id" ON "public"."grade_distribution" USING "btree" ("class_section_id");



CREATE INDEX "idx_grade_distribution_tenant_id" ON "public"."grade_distribution" USING "btree" ("tenant_id");



CREATE INDEX "idx_grade_distribution_term_id" ON "public"."grade_distribution" USING "btree" ("term_id");



CREATE INDEX "idx_grade_scale_definitions_tenant_id" ON "public"."grade_scale_definitions" USING "btree" ("tenant_id");



CREATE INDEX "idx_grade_scale_settings_school_id" ON "public"."grade_scale_settings" USING "btree" ("school_id");



CREATE INDEX "idx_grade_scale_settings_tenant_id" ON "public"."grade_scale_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_grade_trends_date" ON "public"."grade_trends" USING "btree" ("assessment_date" DESC);



CREATE INDEX "idx_grade_trends_student" ON "public"."grade_trends" USING "btree" ("student_id");



CREATE INDEX "idx_grade_trends_tenant" ON "public"."grade_trends" USING "btree" ("tenant_id");



CREATE INDEX "idx_grades_student_id" ON "public"."grades" USING "btree" ("student_id");



CREATE INDEX "idx_grades_tenant_id" ON "public"."grades" USING "btree" ("tenant_id");



CREATE INDEX "idx_grades_verified_by" ON "public"."grades" USING "btree" ("verified_by");



CREATE INDEX "idx_grading_rubrics_active" ON "public"."grading_rubrics" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_grading_rubrics_tenant" ON "public"."grading_rubrics" USING "btree" ("tenant_id");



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



CREATE INDEX "idx_impersonation_logs_impersonated" ON "public"."impersonation_logs" USING "btree" ("impersonated_id");



CREATE INDEX "idx_impersonation_logs_impersonator" ON "public"."impersonation_logs" USING "btree" ("impersonator_id");



CREATE INDEX "idx_impersonation_sessions_tenant_id" ON "public"."impersonation_sessions" USING "btree" ("tenant_id");



CREATE INDEX "idx_import_audit_log_tenant_id" ON "public"."import_audit_log" USING "btree" ("tenant_id");



CREATE INDEX "idx_import_history_tenant_id" ON "public"."import_history" USING "btree" ("tenant_id");



CREATE INDEX "idx_import_idempotency_keys_tenant_id" ON "public"."import_idempotency_keys" USING "btree" ("tenant_id");



CREATE INDEX "idx_import_logs_tenant" ON "public"."import_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_institutional_domains_organization_id" ON "public"."institutional_domains" USING "btree" ("organization_id");



CREATE INDEX "idx_institutional_domains_tenant_id" ON "public"."institutional_domains" USING "btree" ("tenant_id");



CREATE INDEX "idx_integration_logs_tenant_id" ON "public"."integration_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_integration_settings_tenant_id" ON "public"."integration_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_interventions_student" ON "public"."student_interventions" USING "btree" ("student_id");



CREATE INDEX "idx_inventory_items_category" ON "public"."inventory_items" USING "btree" ("category");



CREATE INDEX "idx_inventory_items_tenant" ON "public"."inventory_items" USING "btree" ("tenant_id");



CREATE INDEX "idx_invitations_email" ON "public"."invitations" USING "btree" ("email");



CREATE INDEX "idx_invitations_status" ON "public"."invitations" USING "btree" ("status");



CREATE INDEX "idx_invitations_tenant" ON "public"."invitations" USING "btree" ("tenant_id");



CREATE INDEX "idx_invitations_token" ON "public"."invitations" USING "btree" ("token");



CREATE INDEX "idx_invoice_templates_tenant_id" ON "public"."invoice_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_invoices_status" ON "public"."invoices" USING "btree" ("status");



CREATE INDEX "idx_invoices_student_id" ON "public"."invoices" USING "btree" ("student_id");



CREATE INDEX "idx_invoices_tenant_id" ON "public"."invoices" USING "btree" ("tenant_id");



CREATE INDEX "idx_invoices_term_id" ON "public"."invoices" USING "btree" ("term_id");



CREATE INDEX "idx_leave_requests_status" ON "public"."leave_requests" USING "btree" ("status");



CREATE INDEX "idx_leave_requests_tenant" ON "public"."leave_requests" USING "btree" ("tenant_id");



CREATE INDEX "idx_leave_requests_user" ON "public"."leave_requests" USING "btree" ("user_id");



CREATE INDEX "idx_library_books_school_id" ON "public"."library_books" USING "btree" ("school_id");



CREATE INDEX "idx_library_books_tenant_id" ON "public"."library_books" USING "btree" ("tenant_id");



CREATE INDEX "idx_library_checkouts_tenant_id" ON "public"."library_checkouts" USING "btree" ("tenant_id");



CREATE INDEX "idx_library_transactions_created_by" ON "public"."library_transactions" USING "btree" ("created_by");



CREATE INDEX "idx_library_transactions_tenant_id" ON "public"."library_transactions" USING "btree" ("tenant_id");



CREATE INDEX "idx_materials_school" ON "public"."materials" USING "btree" ("school_id");



CREATE INDEX "idx_materials_shared" ON "public"."materials" USING "btree" ("is_shared");



CREATE INDEX "idx_materials_tenant" ON "public"."materials" USING "btree" ("tenant_id");



CREATE INDEX "idx_mean_score_cache_academic_year_id" ON "public"."mean_score_cache" USING "btree" ("academic_year_id");



CREATE INDEX "idx_mean_score_cache_class_section_id" ON "public"."mean_score_cache" USING "btree" ("class_section_id");



CREATE INDEX "idx_mean_score_cache_student_id" ON "public"."mean_score_cache" USING "btree" ("student_id");



CREATE INDEX "idx_mean_score_cache_tenant_id" ON "public"."mean_score_cache" USING "btree" ("tenant_id");



CREATE INDEX "idx_mean_score_cache_term_id" ON "public"."mean_score_cache" USING "btree" ("term_id");



CREATE INDEX "idx_message_channels_created_by" ON "public"."message_channels" USING "btree" ("created_by");



CREATE INDEX "idx_message_channels_tenant_id" ON "public"."message_channels" USING "btree" ("tenant_id");



CREATE INDEX "idx_message_opt_ins_tenant_id" ON "public"."message_opt_ins" USING "btree" ("tenant_id");



CREATE INDEX "idx_message_opt_ins_user_id" ON "public"."message_opt_ins" USING "btree" ("user_id");



CREATE INDEX "idx_message_templates_category" ON "public"."message_templates" USING "btree" ("category");



CREATE INDEX "idx_message_templates_tenant" ON "public"."message_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_messages_channel" ON "public"."messages" USING "btree" ("channel_id");



CREATE INDEX "idx_messages_tenant_id" ON "public"."messages" USING "btree" ("tenant_id");



CREATE INDEX "idx_mfa_settings_tenant_id" ON "public"."mfa_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_mpesa_settings_tenant_id" ON "public"."mpesa_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_mtn_settings_tenant" ON "public"."mtn_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_network_users_user_id" ON "public"."network_users" USING "btree" ("user_id");



CREATE INDEX "idx_notification_preferences_user_id" ON "public"."notification_preferences" USING "btree" ("user_id");



CREATE INDEX "idx_notification_templates_tenant_id" ON "public"."notification_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_notifications_created" ON "public"."notifications" USING "btree" ("created_at");



CREATE INDEX "idx_notifications_unread" ON "public"."notifications" USING "btree" ("user_id", "is_read") WHERE ("is_read" = false);



CREATE INDEX "idx_notifications_user" ON "public"."notifications" USING "btree" ("user_id");



CREATE INDEX "idx_offline_pack_downloads_pack" ON "public"."offline_pack_downloads" USING "btree" ("pack_id");



CREATE INDEX "idx_offline_pack_downloads_tenant" ON "public"."offline_pack_downloads" USING "btree" ("tenant_id");



CREATE INDEX "idx_offline_pack_downloads_user" ON "public"."offline_pack_downloads" USING "btree" ("user_id");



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



CREATE INDEX "idx_parent_student_rel_parent" ON "public"."parent_student_relationships" USING "btree" ("parent_id");



CREATE INDEX "idx_parent_student_rel_student" ON "public"."parent_student_relationships" USING "btree" ("student_id");



CREATE INDEX "idx_parent_student_rel_tenant" ON "public"."parent_student_relationships" USING "btree" ("tenant_id");



CREATE INDEX "idx_parent_verifications_parent_id" ON "public"."parent_verifications" USING "btree" ("parent_id");



CREATE INDEX "idx_parent_verifications_student_id" ON "public"."parent_verifications" USING "btree" ("student_id");



CREATE INDEX "idx_parental_consents_parent" ON "public"."parental_consents" USING "btree" ("parent_id");



CREATE INDEX "idx_parental_consents_student" ON "public"."parental_consents" USING "btree" ("student_id");



CREATE INDEX "idx_parents_profile_id" ON "public"."parents" USING "btree" ("profile_id");



CREATE INDEX "idx_parents_tenant_id" ON "public"."parents" USING "btree" ("tenant_id");



CREATE INDEX "idx_payment_gateway_settings_tenant" ON "public"."payment_gateway_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_payment_gateways_tenant_id" ON "public"."payment_gateways" USING "btree" ("tenant_id");



CREATE INDEX "idx_payment_plans_status" ON "public"."payment_plans" USING "btree" ("status");



CREATE INDEX "idx_payment_plans_student" ON "public"."payment_plans" USING "btree" ("student_id");



CREATE INDEX "idx_payment_plans_tenant" ON "public"."payment_plans" USING "btree" ("tenant_id");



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



CREATE INDEX "idx_platform_settings_key" ON "public"."platform_settings" USING "btree" ("setting_key");



CREATE INDEX "idx_policy_template_dist_template" ON "public"."policy_template_distributions" USING "btree" ("template_id");



CREATE INDEX "idx_policy_template_dist_tenant" ON "public"."policy_template_distributions" USING "btree" ("tenant_id");



CREATE INDEX "idx_policy_templates_org" ON "public"."policy_templates" USING "btree" ("organization_id");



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



CREATE INDEX "idx_pwa_installations_tenant" ON "public"."pwa_installations" USING "btree" ("tenant_id");



CREATE INDEX "idx_pwa_installations_user" ON "public"."pwa_installations" USING "btree" ("user_id");



CREATE INDEX "idx_reauth_sessions_user_id" ON "public"."reauth_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_receipt_templates_tenant_id" ON "public"."receipt_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_receipts_payment" ON "public"."receipts" USING "btree" ("payment_id");



CREATE INDEX "idx_receipts_tenant_id" ON "public"."receipts" USING "btree" ("tenant_id");



CREATE INDEX "idx_reminder_schedule_tenant_id" ON "public"."reminder_schedule" USING "btree" ("tenant_id");



CREATE INDEX "idx_reminders_sent_rule" ON "public"."assignment_reminders_sent" USING "btree" ("rule_id");



CREATE INDEX "idx_reminders_sent_student" ON "public"."assignment_reminders_sent" USING "btree" ("student_id");



CREATE INDEX "idx_report_templates_tenant" ON "public"."report_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_resource_permissions_resource" ON "public"."resource_permissions" USING "btree" ("resource_id");



CREATE INDEX "idx_resource_permissions_tenant" ON "public"."resource_permissions" USING "btree" ("tenant_id");



CREATE INDEX "idx_resource_usage_log_created" ON "public"."resource_usage_log" USING "btree" ("created_at");



CREATE INDEX "idx_resource_usage_log_resource" ON "public"."resource_usage_log" USING "btree" ("resource_id");



CREATE INDEX "idx_resource_usage_log_user" ON "public"."resource_usage_log" USING "btree" ("user_id");



CREATE INDEX "idx_risk_alerts_severity" ON "public"."risk_alerts" USING "btree" ("severity");



CREATE INDEX "idx_risk_alerts_status" ON "public"."risk_alerts" USING "btree" ("status") WHERE ("status" = 'active'::"text");



CREATE INDEX "idx_risk_alerts_student" ON "public"."risk_alerts" USING "btree" ("student_id");



CREATE INDEX "idx_risk_alerts_tenant" ON "public"."risk_alerts" USING "btree" ("tenant_id");



CREATE INDEX "idx_risk_history_student" ON "public"."risk_prediction_history" USING "btree" ("student_id", "prediction_date");



CREATE INDEX "idx_risk_scores_level" ON "public"."student_risk_scores" USING "btree" ("risk_level") WHERE ("risk_level" = ANY (ARRAY['critical'::"text", 'high'::"text"]));



CREATE INDEX "idx_risk_scores_overall" ON "public"."student_risk_scores" USING "btree" ("overall_risk_score" DESC);



CREATE INDEX "idx_risk_scores_student" ON "public"."student_risk_scores" USING "btree" ("student_id");



CREATE INDEX "idx_risk_scores_tenant" ON "public"."student_risk_scores" USING "btree" ("tenant_id");



CREATE INDEX "idx_role_audit_created" ON "public"."role_assignment_audit" USING "btree" ("created_at");



CREATE INDEX "idx_role_audit_tenant" ON "public"."role_assignment_audit" USING "btree" ("tenant_id");



CREATE INDEX "idx_role_audit_user" ON "public"."role_assignment_audit" USING "btree" ("user_id");



CREATE INDEX "idx_role_context_effective_dates" ON "public"."role_context" USING "btree" ("effective_from", "effective_to");



CREATE INDEX "idx_role_context_effective_from" ON "public"."role_context" USING "btree" ("effective_from");



CREATE INDEX "idx_role_context_tenant_id" ON "public"."role_context" USING "btree" ("tenant_id");



CREATE INDEX "idx_role_context_user_id" ON "public"."role_context" USING "btree" ("user_id");



CREATE INDEX "idx_route_stops_route" ON "public"."route_stops" USING "btree" ("route_id");



CREATE INDEX "idx_rubric_criteria_rubric" ON "public"."rubric_criteria" USING "btree" ("rubric_id");



CREATE INDEX "idx_rubric_levels_criteria" ON "public"."rubric_levels" USING "btree" ("criteria_id");



CREATE INDEX "idx_schedule_slots_class" ON "public"."schedule_slots" USING "btree" ("class_section_id");



CREATE INDEX "idx_schedule_slots_teacher" ON "public"."schedule_slots" USING "btree" ("teacher_id");



CREATE INDEX "idx_schedule_slots_tenant" ON "public"."schedule_slots" USING "btree" ("tenant_id");



CREATE INDEX "idx_scholarships_tenant_id" ON "public"."scholarships" USING "btree" ("tenant_id");



CREATE INDEX "idx_schools_tenant_id" ON "public"."schools" USING "btree" ("tenant_id");



CREATE INDEX "idx_security_audit_log_tenant_id" ON "public"."security_audit_log" USING "btree" ("tenant_id");



CREATE INDEX "idx_security_audit_log_user_id" ON "public"."security_audit_log" USING "btree" ("user_id");



CREATE INDEX "idx_security_settings_tenant_id" ON "public"."security_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_sensitive_action_log_created_at" ON "public"."sensitive_action_log" USING "btree" ("created_at");



CREATE INDEX "idx_sensitive_action_log_entity" ON "public"."sensitive_action_log" USING "btree" ("entity_type", "entity_id");



CREATE INDEX "idx_sensitive_action_log_tenant_id" ON "public"."sensitive_action_log" USING "btree" ("tenant_id");



CREATE INDEX "idx_sensitive_action_log_user_id" ON "public"."sensitive_action_log" USING "btree" ("user_id");



CREATE INDEX "idx_sms_logs_created" ON "public"."sms_logs" USING "btree" ("created_at");



CREATE INDEX "idx_sms_logs_tenant" ON "public"."sms_logs" USING "btree" ("tenant_id");



CREATE INDEX "idx_sms_settings_tenant_id" ON "public"."sms_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_sso_settings_tenant_id" ON "public"."sso_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_staff_assignments_class_section_id" ON "public"."staff_assignments" USING "btree" ("class_section_id");



CREATE INDEX "idx_staff_assignments_effective_dates" ON "public"."staff_assignments" USING "btree" ("effective_from", "effective_to");



CREATE INDEX "idx_staff_assignments_homeroom" ON "public"."staff_assignments" USING "btree" ("class_section_id") WHERE ("is_homeroom_teacher" = true);



CREATE INDEX "idx_staff_assignments_tenant_id" ON "public"."staff_assignments" USING "btree" ("tenant_id");



CREATE INDEX "idx_staff_assignments_user_id" ON "public"."staff_assignments" USING "btree" ("user_id");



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



CREATE INDEX "idx_student_subject_enrollment_active" ON "public"."student_subject_enrollment" USING "btree" ("student_id") WHERE ("withdrawn_at" IS NULL);



CREATE INDEX "idx_student_subject_enrollment_student_id" ON "public"."student_subject_enrollment" USING "btree" ("student_id");



CREATE INDEX "idx_student_subject_enrollment_subject_code" ON "public"."student_subject_enrollment" USING "btree" ("subject_code");



CREATE INDEX "idx_student_subject_enrollment_tenant_id" ON "public"."student_subject_enrollment" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_transfers_student_id" ON "public"."student_transfers" USING "btree" ("student_id");



CREATE INDEX "idx_student_transfers_tenant_id" ON "public"."student_transfers" USING "btree" ("tenant_id");



CREATE INDEX "idx_student_transport_route" ON "public"."student_transport" USING "btree" ("route_id");



CREATE INDEX "idx_student_transport_student" ON "public"."student_transport" USING "btree" ("student_id");



CREATE INDEX "idx_students_admission" ON "public"."students" USING "btree" ("admission_number");



CREATE INDEX "idx_students_class_section_id" ON "public"."students" USING "btree" ("class_section_id");



CREATE INDEX "idx_students_profile_id" ON "public"."students" USING "btree" ("profile_id");



CREATE INDEX "idx_students_school_id" ON "public"."students" USING "btree" ("school_id");



CREATE INDEX "idx_students_tenant_id" ON "public"."students" USING "btree" ("tenant_id");



CREATE INDEX "idx_subject_catalog_code" ON "public"."subject_catalog" USING "btree" ("subject_code");



CREATE INDEX "idx_subject_catalog_tenant" ON "public"."subject_catalog" USING "btree" ("tenant_id");



CREATE INDEX "idx_subject_option_groups_tenant" ON "public"."subject_option_groups" USING "btree" ("tenant_id");



CREATE INDEX "idx_submission_files_submission" ON "public"."submission_files" USING "btree" ("submission_id");



CREATE INDEX "idx_submission_files_tenant" ON "public"."submission_files" USING "btree" ("tenant_id");



CREATE INDEX "idx_submission_rubric_scores_criteria" ON "public"."submission_rubric_scores" USING "btree" ("criteria_id");



CREATE INDEX "idx_submission_rubric_scores_submission" ON "public"."submission_rubric_scores" USING "btree" ("submission_id");



CREATE INDEX "idx_submissions_assignment" ON "public"."assignment_submissions" USING "btree" ("assignment_id");



CREATE INDEX "idx_submissions_status" ON "public"."assignment_submissions" USING "btree" ("status");



CREATE INDEX "idx_submissions_student" ON "public"."assignment_submissions" USING "btree" ("student_id");



CREATE INDEX "idx_submissions_submitted_at" ON "public"."assignment_submissions" USING "btree" ("submitted_at");



CREATE INDEX "idx_submissions_tenant" ON "public"."assignment_submissions" USING "btree" ("tenant_id");



CREATE INDEX "idx_subscription_assignments_school_id" ON "public"."subscription_assignments" USING "btree" ("school_id");



CREATE INDEX "idx_subscription_assignments_tenant_id" ON "public"."subscription_assignments" USING "btree" ("tenant_id");



CREATE INDEX "idx_subscription_invoices_organization_id" ON "public"."subscription_invoices" USING "btree" ("organization_id");



CREATE INDEX "idx_substitute_assignments_dates" ON "public"."substitute_assignments" USING "btree" ("start_date", "end_date");



CREATE INDEX "idx_substitute_assignments_tenant" ON "public"."substitute_assignments" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_addons_tenant_id" ON "public"."tenant_addons" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_config_tenant_id" ON "public"."tenant_config" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_feature_flags_tenant_id" ON "public"."tenant_feature_flags" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_feature_overrides_created_by" ON "public"."tenant_feature_overrides" USING "btree" ("created_by");



CREATE INDEX "idx_tenant_feature_overrides_tenant_id" ON "public"."tenant_feature_overrides" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_plans_tenant_id" ON "public"."tenant_plans" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_settings_tenant" ON "public"."tenant_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_subscription_tenant_id" ON "public"."tenant_subscription" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenant_usage_tenant" ON "public"."tenant_usage" USING "btree" ("tenant_id");



CREATE INDEX "idx_tenants_organization_id" ON "public"."tenants" USING "btree" ("organization_id");



CREATE INDEX "idx_tenants_registry_domain" ON "public"."tenants_registry" USING "btree" ("custom_domain");



CREATE INDEX "idx_tenants_registry_subdomain" ON "public"."tenants_registry" USING "btree" ("subdomain");



CREATE INDEX "idx_terms_academic_year_id" ON "public"."terms" USING "btree" ("academic_year_id");



CREATE INDEX "idx_terms_tenant_id" ON "public"."terms" USING "btree" ("tenant_id");



CREATE INDEX "idx_timetable_conflicts_status" ON "public"."timetable_conflicts" USING "btree" ("status") WHERE ("status" = 'active'::"text");



CREATE INDEX "idx_timetable_conflicts_tenant" ON "public"."timetable_conflicts" USING "btree" ("tenant_id");



CREATE INDEX "idx_timetable_slots_class_section_id" ON "public"."timetable_slots" USING "btree" ("class_section_id");



CREATE INDEX "idx_timetable_slots_tenant_id" ON "public"."timetable_slots" USING "btree" ("tenant_id");



CREATE INDEX "idx_timetable_templates_school_id" ON "public"."timetable_templates" USING "btree" ("school_id");



CREATE INDEX "idx_timetable_templates_tenant_id" ON "public"."timetable_templates" USING "btree" ("tenant_id");



CREATE INDEX "idx_transcript_requests_student" ON "public"."transcript_requests" USING "btree" ("student_id");



CREATE INDEX "idx_translations_tenant_id" ON "public"."translations" USING "btree" ("tenant_id");



CREATE INDEX "idx_transport_routes_tenant" ON "public"."transport_routes" USING "btree" ("tenant_id");



CREATE INDEX "idx_upgrade_requests_tenant_id" ON "public"."upgrade_requests" USING "btree" ("tenant_id");



CREATE INDEX "idx_usage_counters_tenant_id" ON "public"."usage_counters" USING "btree" ("tenant_id");



CREATE INDEX "idx_usage_events_tenant_id" ON "public"."usage_events" USING "btree" ("tenant_id");



CREATE INDEX "idx_usage_events_user_id" ON "public"."usage_events" USING "btree" ("user_id");



CREATE INDEX "idx_usage_snapshots_daily_tenant_id" ON "public"."usage_snapshots_daily" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_2fa_user" ON "public"."user_2fa" USING "btree" ("user_id");



CREATE INDEX "idx_user_accessibility_preferences_user_id" ON "public"."user_accessibility_preferences" USING "btree" ("user_id");



CREATE INDEX "idx_user_identity_user_id" ON "public"."user_identity" USING "btree" ("user_id");



CREATE INDEX "idx_user_invitations_email" ON "public"."user_invitations" USING "btree" ("email");



CREATE INDEX "idx_user_invitations_status" ON "public"."user_invitations" USING "btree" ("status");



CREATE INDEX "idx_user_invitations_tenant" ON "public"."user_invitations" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_invitations_token" ON "public"."user_invitations" USING "btree" ("token");



CREATE INDEX "idx_user_invitations_v2_expires_at" ON "public"."user_invitations_v2" USING "btree" ("expires_at");



CREATE INDEX "idx_user_invitations_v2_status" ON "public"."user_invitations_v2" USING "btree" ("status");



CREATE INDEX "idx_user_invitations_v2_tenant_id" ON "public"."user_invitations_v2" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_invitations_v2_token" ON "public"."user_invitations_v2" USING "btree" ("invitation_token");



CREATE INDEX "idx_user_invitations_v2_username" ON "public"."user_invitations_v2" USING "btree" ("tenant_id", "username");



CREATE INDEX "idx_user_locale_preferences_user_id" ON "public"."user_locale_preferences" USING "btree" ("user_id");



CREATE INDEX "idx_user_mfa_user_id" ON "public"."user_mfa" USING "btree" ("user_id");



CREATE INDEX "idx_user_roles_role" ON "public"."user_roles" USING "btree" ("role");



CREATE INDEX "idx_user_roles_school_id" ON "public"."user_roles" USING "btree" ("school_id");



CREATE INDEX "idx_user_roles_tenant_id" ON "public"."user_roles" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_roles_user_id" ON "public"."user_roles" USING "btree" ("user_id");



CREATE INDEX "idx_user_schools_school_id" ON "public"."user_schools" USING "btree" ("school_id");



CREATE INDEX "idx_user_schools_user_id" ON "public"."user_schools" USING "btree" ("user_id");



CREATE INDEX "idx_user_security_settings_tenant" ON "public"."user_security_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_security_settings_user" ON "public"."user_security_settings" USING "btree" ("user_id");



CREATE INDEX "idx_user_sessions_tenant_id" ON "public"."user_sessions" USING "btree" ("tenant_id");



CREATE INDEX "idx_user_sessions_user" ON "public"."user_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_user_sessions_user_id" ON "public"."user_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_username_identities_user_id" ON "public"."username_identities" USING "btree" ("user_id");



CREATE INDEX "idx_warnings_student" ON "public"."early_warning_indicators" USING "btree" ("student_id", "is_active");



CREATE INDEX "idx_webauthn_challenges_expires" ON "public"."webauthn_challenges" USING "btree" ("expires_at");



CREATE INDEX "idx_webauthn_challenges_user" ON "public"."webauthn_challenges" USING "btree" ("user_id");



CREATE UNIQUE INDEX "idx_webauthn_credentials_credential_id" ON "public"."webauthn_credentials" USING "btree" ("credential_id");



CREATE INDEX "idx_webauthn_credentials_user" ON "public"."webauthn_credentials" USING "btree" ("user_id");



CREATE INDEX "idx_webhook_endpoints_tenant_id" ON "public"."webhook_endpoints" USING "btree" ("tenant_id");



CREATE INDEX "idx_webhook_logs_processed" ON "public"."webhook_logs" USING "btree" ("processed_at");



CREATE INDEX "idx_webhook_logs_provider" ON "public"."webhook_logs" USING "btree" ("provider");



CREATE INDEX "idx_webhooks_endpoint" ON "public"."webhook_deliveries" USING "btree" ("webhook_endpoint_id");



CREATE INDEX "idx_whatsapp_settings_tenant_id" ON "public"."whatsapp_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_workflow_executions_tenant_id" ON "public"."workflow_executions" USING "btree" ("tenant_id");



CREATE OR REPLACE TRIGGER "consent_audit_trigger" AFTER UPDATE ON "public"."parental_consents" FOR EACH ROW EXECUTE FUNCTION "public"."log_consent_change"();



CREATE OR REPLACE TRIGGER "set_assignment_submissions_updated_at" BEFORE UPDATE ON "public"."assignment_submissions" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "set_assignments_updated_at" BEFORE UPDATE ON "public"."assignments" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_grading_rubrics_updated_at" BEFORE UPDATE ON "public"."grading_rubrics" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_submission_rubric_scores_updated_at" BEFORE UPDATE ON "public"."submission_rubric_scores" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



ALTER TABLE ONLY "public"."academic_years"
    ADD CONSTRAINT "academic_years_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."academic_years"
    ADD CONSTRAINT "academic_years_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."activities"
    ADD CONSTRAINT "activities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."ai_settings"
    ADD CONSTRAINT "ai_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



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



ALTER TABLE ONLY "public"."assignment_files"
    ADD CONSTRAINT "assignment_files_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "public"."assignments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_files"
    ADD CONSTRAINT "assignment_files_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_files"
    ADD CONSTRAINT "assignment_files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."assignment_reminder_rules"
    ADD CONSTRAINT "assignment_reminder_rules_assignment_id_fkey" FOREIGN KEY ("assignment_id") REFERENCES "public"."assignments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_reminder_rules"
    ADD CONSTRAINT "assignment_reminder_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_reminders_sent"
    ADD CONSTRAINT "assignment_reminders_sent_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_reminders_sent"
    ADD CONSTRAINT "assignment_reminders_sent_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."assignment_reminder_rules"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_reminders_sent"
    ADD CONSTRAINT "assignment_reminders_sent_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_reminders_sent"
    ADD CONSTRAINT "assignment_reminders_sent_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignments"
    ADD CONSTRAINT "assignments_rubric_id_fkey" FOREIGN KEY ("rubric_id") REFERENCES "public"."grading_rubrics"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."attendance_patterns"
    ADD CONSTRAINT "attendance_patterns_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."attendance_patterns"
    ADD CONSTRAINT "attendance_patterns_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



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



ALTER TABLE ONLY "public"."consent_audit_log"
    ADD CONSTRAINT "consent_audit_log_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."consent_audit_log"
    ADD CONSTRAINT "consent_audit_log_consent_id_fkey" FOREIGN KEY ("consent_id") REFERENCES "public"."parental_consents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."consent_audit_log"
    ADD CONSTRAINT "consent_audit_log_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."conversation_messages"
    ADD CONSTRAINT "conversation_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."parent_teacher_conversations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."conversation_messages"
    ADD CONSTRAINT "conversation_messages_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."conversation_messages"
    ADD CONSTRAINT "conversation_messages_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."course_materials"
    ADD CONSTRAINT "course_materials_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."course_materials"
    ADD CONSTRAINT "course_materials_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."courses"("id") ON DELETE SET NULL;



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



ALTER TABLE ONLY "public"."early_warning_indicators"
    ADD CONSTRAINT "early_warning_indicators_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."early_warning_indicators"
    ADD CONSTRAINT "early_warning_indicators_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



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



ALTER TABLE ONLY "public"."expense_approvals"
    ADD CONSTRAINT "expense_approvals_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."expense_approvals"
    ADD CONSTRAINT "expense_approvals_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."expense_approvals"
    ADD CONSTRAINT "expense_approvals_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."fee_reminder_logs"
    ADD CONSTRAINT "fee_reminder_logs_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."fee_reminder_logs"
    ADD CONSTRAINT "fee_reminder_logs_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."fee_reminder_logs"
    ADD CONSTRAINT "fee_reminder_logs_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "public"."fee_reminder_rules"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."fee_reminder_logs"
    ADD CONSTRAINT "fee_reminder_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."fee_reminder_logs"
    ADD CONSTRAINT "fee_reminder_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."fee_reminder_rules"
    ADD CONSTRAINT "fee_reminder_rules_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "public"."message_templates"("id");



ALTER TABLE ONLY "public"."fee_reminder_rules"
    ADD CONSTRAINT "fee_reminder_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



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



ALTER TABLE ONLY "public"."assignments"
    ADD CONSTRAINT "fk_assignments_class_section" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignments"
    ADD CONSTRAINT "fk_assignments_course" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignments"
    ADD CONSTRAINT "fk_assignments_created_by" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."assignments"
    ADD CONSTRAINT "fk_assignments_school" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignments"
    ADD CONSTRAINT "fk_assignments_tenant" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignments"
    ADD CONSTRAINT "fk_assignments_term" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id") ON DELETE CASCADE;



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



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "fk_students_class_section_id" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "fk_students_profile_id" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "fk_students_school_id" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "fk_students_tenant_id" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."subject_catalog"
    ADD CONSTRAINT "fk_subject_catalog_option_group" FOREIGN KEY ("optional_group_id") REFERENCES "public"."subject_option_groups"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_assignment" FOREIGN KEY ("assignment_id") REFERENCES "public"."assignments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_graded_by" FOREIGN KEY ("graded_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_previous" FOREIGN KEY ("previous_submission_id") REFERENCES "public"."assignment_submissions"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_student" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."assignment_submissions"
    ADD CONSTRAINT "fk_submissions_tenant" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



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



ALTER TABLE ONLY "public"."grade_trends"
    ADD CONSTRAINT "grade_trends_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grade_trends"
    ADD CONSTRAINT "grade_trends_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."courses"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."grade_trends"
    ADD CONSTRAINT "grade_trends_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grade_trends"
    ADD CONSTRAINT "grade_trends_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "public"."assessments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."grades"
    ADD CONSTRAINT "grades_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."grading_rubrics"
    ADD CONSTRAINT "grading_rubrics_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."grading_rubrics"
    ADD CONSTRAINT "grading_rubrics_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."impersonation_logs"
    ADD CONSTRAINT "impersonation_logs_impersonated_id_fkey" FOREIGN KEY ("impersonated_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."impersonation_logs"
    ADD CONSTRAINT "impersonation_logs_impersonator_id_fkey" FOREIGN KEY ("impersonator_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."impersonation_logs"
    ADD CONSTRAINT "impersonation_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."import_locks"
    ADD CONSTRAINT "import_locks_locked_by_fkey" FOREIGN KEY ("locked_by") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."import_locks"
    ADD CONSTRAINT "import_locks_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."import_logs"
    ADD CONSTRAINT "import_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."import_logs"
    ADD CONSTRAINT "import_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."inventory_items"
    ADD CONSTRAINT "inventory_items_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."invitations"
    ADD CONSTRAINT "invitations_accepted_by_fkey" FOREIGN KEY ("accepted_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."invitations"
    ADD CONSTRAINT "invitations_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."invitations"
    ADD CONSTRAINT "invitations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "invoices_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "invoices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."invoices"
    ADD CONSTRAINT "invoices_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."leave_requests"
    ADD CONSTRAINT "leave_requests_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."leave_requests"
    ADD CONSTRAINT "leave_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."leave_requests"
    ADD CONSTRAINT "leave_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."materials"
    ADD CONSTRAINT "materials_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."materials"
    ADD CONSTRAINT "materials_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."materials"
    ADD CONSTRAINT "materials_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."message_templates"
    ADD CONSTRAINT "message_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mpesa_settings"
    ADD CONSTRAINT "mpesa_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."mtn_settings"
    ADD CONSTRAINT "mtn_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."offline_pack_downloads"
    ADD CONSTRAINT "offline_pack_downloads_pack_id_fkey" FOREIGN KEY ("pack_id") REFERENCES "public"."offline_packs"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."offline_pack_downloads"
    ADD CONSTRAINT "offline_pack_downloads_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."offline_pack_downloads"
    ADD CONSTRAINT "offline_pack_downloads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."onboarding_state"
    ADD CONSTRAINT "onboarding_state_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_student_links"
    ADD CONSTRAINT "parent_student_links_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."parents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_student_links"
    ADD CONSTRAINT "parent_student_links_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_student_relationships"
    ADD CONSTRAINT "parent_student_relationships_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_student_relationships"
    ADD CONSTRAINT "parent_student_relationships_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_student_relationships"
    ADD CONSTRAINT "parent_student_relationships_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_teacher_conversations"
    ADD CONSTRAINT "parent_teacher_conversations_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_teacher_conversations"
    ADD CONSTRAINT "parent_teacher_conversations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."parent_teacher_conversations"
    ADD CONSTRAINT "parent_teacher_conversations_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."courses"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."parent_teacher_conversations"
    ADD CONSTRAINT "parent_teacher_conversations_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parent_teacher_conversations"
    ADD CONSTRAINT "parent_teacher_conversations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parental_consents"
    ADD CONSTRAINT "parental_consents_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parental_consents"
    ADD CONSTRAINT "parental_consents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parental_consents"
    ADD CONSTRAINT "parental_consents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parents"
    ADD CONSTRAINT "parents_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."parents"
    ADD CONSTRAINT "parents_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payment_gateway_settings"
    ADD CONSTRAINT "payment_gateway_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payment_plans"
    ADD CONSTRAINT "payment_plans_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."payment_plans"
    ADD CONSTRAINT "payment_plans_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payment_plans"
    ADD CONSTRAINT "payment_plans_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."payments"
    ADD CONSTRAINT "payments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."performance_metrics"
    ADD CONSTRAINT "performance_metrics_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."platform_admins"
    ADD CONSTRAINT "platform_admins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."platform_settings"
    ADD CONSTRAINT "platform_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."policy_template_distributions"
    ADD CONSTRAINT "policy_template_distributions_distributed_by_fkey" FOREIGN KEY ("distributed_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."policy_template_distributions"
    ADD CONSTRAINT "policy_template_distributions_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "public"."policy_templates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."policy_template_distributions"
    ADD CONSTRAINT "policy_template_distributions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."policy_templates"
    ADD CONSTRAINT "policy_templates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."policy_templates"
    ADD CONSTRAINT "policy_templates_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."program_credit_requirements"
    ADD CONSTRAINT "program_credit_requirements_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pwa_installations"
    ADD CONSTRAINT "pwa_installations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pwa_installations"
    ADD CONSTRAINT "pwa_installations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."report_templates"
    ADD CONSTRAINT "report_templates_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."report_templates"
    ADD CONSTRAINT "report_templates_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."resource_permissions"
    ADD CONSTRAINT "resource_permissions_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."resource_permissions"
    ADD CONSTRAINT "resource_permissions_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "public"."library_books"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."resource_permissions"
    ADD CONSTRAINT "resource_permissions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."resource_usage_log"
    ADD CONSTRAINT "resource_usage_log_resource_id_fkey" FOREIGN KEY ("resource_id") REFERENCES "public"."library_books"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."resource_usage_log"
    ADD CONSTRAINT "resource_usage_log_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."resource_usage_log"
    ADD CONSTRAINT "resource_usage_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."risk_alerts"
    ADD CONSTRAINT "risk_alerts_acknowledged_by_fkey" FOREIGN KEY ("acknowledged_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."risk_alerts"
    ADD CONSTRAINT "risk_alerts_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."risk_alerts"
    ADD CONSTRAINT "risk_alerts_risk_score_id_fkey" FOREIGN KEY ("risk_score_id") REFERENCES "public"."student_risk_scores"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."risk_alerts"
    ADD CONSTRAINT "risk_alerts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."risk_alerts"
    ADD CONSTRAINT "risk_alerts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."risk_prediction_history"
    ADD CONSTRAINT "risk_prediction_history_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."risk_prediction_history"
    ADD CONSTRAINT "risk_prediction_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."role_assignment_audit"
    ADD CONSTRAINT "role_assignment_audit_performed_by_fkey" FOREIGN KEY ("performed_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."role_assignment_audit"
    ADD CONSTRAINT "role_assignment_audit_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."role_assignment_audit"
    ADD CONSTRAINT "role_assignment_audit_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."role_context"
    ADD CONSTRAINT "role_context_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."role_context"
    ADD CONSTRAINT "role_context_reports_to_fkey" FOREIGN KEY ("reports_to") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."role_context"
    ADD CONSTRAINT "role_context_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."role_context"
    ADD CONSTRAINT "role_context_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."route_stops"
    ADD CONSTRAINT "route_stops_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."route_stops"
    ADD CONSTRAINT "route_stops_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rubric_criteria"
    ADD CONSTRAINT "rubric_criteria_rubric_id_fkey" FOREIGN KEY ("rubric_id") REFERENCES "public"."grading_rubrics"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rubric_criteria"
    ADD CONSTRAINT "rubric_criteria_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rubric_levels"
    ADD CONSTRAINT "rubric_levels_criteria_id_fkey" FOREIGN KEY ("criteria_id") REFERENCES "public"."rubric_criteria"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."rubric_levels"
    ADD CONSTRAINT "rubric_levels_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."schedule_slots"
    ADD CONSTRAINT "schedule_slots_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."schedule_slots"
    ADD CONSTRAINT "schedule_slots_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."schedule_slots"
    ADD CONSTRAINT "schedule_slots_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."schedule_slots"
    ADD CONSTRAINT "schedule_slots_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."schools"
    ADD CONSTRAINT "schools_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."seasonal_risk_factors"
    ADD CONSTRAINT "seasonal_risk_factors_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sensitive_action_log"
    ADD CONSTRAINT "sensitive_action_log_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sensitive_action_log"
    ADD CONSTRAINT "sensitive_action_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."sms_logs"
    ADD CONSTRAINT "sms_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff_assignments"
    ADD CONSTRAINT "staff_assignments_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."staff_assignments"
    ADD CONSTRAINT "staff_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff_assignments"
    ADD CONSTRAINT "staff_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id");



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."staff"
    ADD CONSTRAINT "staff_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_course_enrollments"
    ADD CONSTRAINT "student_course_enrollments_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."student_course_enrollments"
    ADD CONSTRAINT "student_course_enrollments_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_course_enrollments"
    ADD CONSTRAINT "student_course_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_course_enrollments"
    ADD CONSTRAINT "student_course_enrollments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_course_enrollments"
    ADD CONSTRAINT "student_course_enrollments_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."student_gpa_records"
    ADD CONSTRAINT "student_gpa_records_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."student_gpa_records"
    ADD CONSTRAINT "student_gpa_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_gpa_records"
    ADD CONSTRAINT "student_gpa_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_gpa_records"
    ADD CONSTRAINT "student_gpa_records_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."student_interventions"
    ADD CONSTRAINT "student_interventions_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."student_interventions"
    ADD CONSTRAINT "student_interventions_risk_alert_id_fkey" FOREIGN KEY ("risk_alert_id") REFERENCES "public"."risk_alerts"("id");



ALTER TABLE ONLY "public"."student_interventions"
    ADD CONSTRAINT "student_interventions_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_interventions"
    ADD CONSTRAINT "student_interventions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_risk_scores"
    ADD CONSTRAINT "student_risk_scores_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id");



ALTER TABLE ONLY "public"."student_risk_scores"
    ADD CONSTRAINT "student_risk_scores_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_risk_scores"
    ADD CONSTRAINT "student_risk_scores_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_risk_scores"
    ADD CONSTRAINT "student_risk_scores_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "public"."terms"("id");



ALTER TABLE ONLY "public"."student_subject_enrollment"
    ADD CONSTRAINT "student_subject_enrollment_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."student_subject_enrollment"
    ADD CONSTRAINT "student_subject_enrollment_optional_group_id_fkey" FOREIGN KEY ("optional_group_id") REFERENCES "public"."subject_option_groups"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."student_subject_enrollment"
    ADD CONSTRAINT "student_subject_enrollment_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_subject_enrollment"
    ADD CONSTRAINT "student_subject_enrollment_subject_catalog_id_fkey" FOREIGN KEY ("subject_catalog_id") REFERENCES "public"."subject_catalog"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."student_subject_enrollment"
    ADD CONSTRAINT "student_subject_enrollment_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "student_transport_dropoff_stop_id_fkey" FOREIGN KEY ("dropoff_stop_id") REFERENCES "public"."route_stops"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "student_transport_pickup_stop_id_fkey" FOREIGN KEY ("pickup_stop_id") REFERENCES "public"."route_stops"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "student_transport_route_id_fkey" FOREIGN KEY ("route_id") REFERENCES "public"."transport_routes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "student_transport_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."student_transport"
    ADD CONSTRAINT "student_transport_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_profile_id_fkey" FOREIGN KEY ("profile_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."subject_catalog"
    ADD CONSTRAINT "subject_catalog_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."subject_catalog"
    ADD CONSTRAINT "subject_catalog_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."subject_option_groups"
    ADD CONSTRAINT "subject_option_groups_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."submission_files"
    ADD CONSTRAINT "submission_files_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "public"."assignment_submissions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."submission_files"
    ADD CONSTRAINT "submission_files_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."submission_files"
    ADD CONSTRAINT "submission_files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."submission_rubric_scores"
    ADD CONSTRAINT "submission_rubric_scores_criteria_id_fkey" FOREIGN KEY ("criteria_id") REFERENCES "public"."rubric_criteria"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."submission_rubric_scores"
    ADD CONSTRAINT "submission_rubric_scores_level_id_fkey" FOREIGN KEY ("level_id") REFERENCES "public"."rubric_levels"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."submission_rubric_scores"
    ADD CONSTRAINT "submission_rubric_scores_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "public"."assignment_submissions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."submission_rubric_scores"
    ADD CONSTRAINT "submission_rubric_scores_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."substitute_assignments"
    ADD CONSTRAINT "substitute_assignments_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."substitute_assignments"
    ADD CONSTRAINT "substitute_assignments_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."class_sections"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."substitute_assignments"
    ADD CONSTRAINT "substitute_assignments_original_teacher_id_fkey" FOREIGN KEY ("original_teacher_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."substitute_assignments"
    ADD CONSTRAINT "substitute_assignments_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."courses"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."substitute_assignments"
    ADD CONSTRAINT "substitute_assignments_substitute_teacher_id_fkey" FOREIGN KEY ("substitute_teacher_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."substitute_assignments"
    ADD CONSTRAINT "substitute_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tenant_feature_flags"
    ADD CONSTRAINT "tenant_feature_flags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tenant_settings"
    ADD CONSTRAINT "tenant_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tenant_usage"
    ADD CONSTRAINT "tenant_usage_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "tenants_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tenants_registry"
    ADD CONSTRAINT "tenants_registry_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "public"."academic_years"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."terms"
    ADD CONSTRAINT "terms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."timetable_conflicts"
    ADD CONSTRAINT "timetable_conflicts_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."timetable_conflicts"
    ADD CONSTRAINT "timetable_conflicts_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."timetable_conflicts"
    ADD CONSTRAINT "timetable_conflicts_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."transcript_requests"
    ADD CONSTRAINT "transcript_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."transcript_requests"
    ADD CONSTRAINT "transcript_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."transcript_requests"
    ADD CONSTRAINT "transcript_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."transport_routes"
    ADD CONSTRAINT "transport_routes_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_2fa"
    ADD CONSTRAINT "user_2fa_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_identity"
    ADD CONSTRAINT "user_identity_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_invitations"
    ADD CONSTRAINT "user_invitations_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."user_invitations"
    ADD CONSTRAINT "user_invitations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_invitations"
    ADD CONSTRAINT "user_invitations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_invitations_v2"
    ADD CONSTRAINT "user_invitations_v2_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."class_sections"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."user_invitations_v2"
    ADD CONSTRAINT "user_invitations_v2_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."user_invitations_v2"
    ADD CONSTRAINT "user_invitations_v2_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."user_invitations_v2"
    ADD CONSTRAINT "user_invitations_v2_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_roles"
    ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_security_settings"
    ADD CONSTRAINT "user_security_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_security_settings"
    ADD CONSTRAINT "user_security_settings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id");



ALTER TABLE ONLY "public"."user_sessions"
    ADD CONSTRAINT "user_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."webauthn_challenges"
    ADD CONSTRAINT "webauthn_challenges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."webauthn_credentials"
    ADD CONSTRAINT "webauthn_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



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



ALTER TABLE "public"."ai_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ai_settings_manage" ON "public"."ai_settings" USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "ai_settings"."tenant_id")))));



ALTER TABLE "public"."analytics_events" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "analytics_events_insert" ON "public"."analytics_events" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "analytics_events_select" ON "public"."analytics_events" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'school_admin'::"public"."app_role"]))))));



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



ALTER TABLE "public"."assignment_files" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "assignment_files_modify" ON "public"."assignment_files" USING (((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignment_files"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "assignment_files_select" ON "public"."assignment_files" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignment_files"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid")))) OR (EXISTS ( SELECT 1
   FROM "public"."assignments" "a"
  WHERE (("a"."id" = "assignment_files"."assignment_id") AND ("a"."status" = 'published'::"public"."assignment_status") AND (EXISTS ( SELECT 1
           FROM "public"."enrollments" "e"
          WHERE (("e"."student_id" IN ( SELECT "students"."id"
                   FROM "public"."students"
                  WHERE ("students"."profile_id" = ( SELECT "auth"."uid"() AS "uid")))) AND ("e"."class_section_id" = "a"."class_section_id") AND ("e"."status" = 'active'::"text")))))))));



ALTER TABLE "public"."assignment_reminder_rules" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."assignment_reminders_sent" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."assignment_submissions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."assignments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "assignments_delete" ON "public"."assignments" FOR DELETE USING ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignments"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "assignments_insert" ON "public"."assignments" FOR INSERT WITH CHECK (((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignments"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "assignments_select" ON "public"."assignments" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignments"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid")))) OR (("status" = 'published'::"public"."assignment_status") AND (EXISTS ( SELECT 1
   FROM "public"."enrollments" "e"
  WHERE (("e"."student_id" IN ( SELECT "students"."id"
           FROM "public"."students"
          WHERE ("students"."profile_id" = ( SELECT "auth"."uid"() AS "uid")))) AND ("e"."class_section_id" = "assignments"."class_section_id") AND ("e"."status" = 'active'::"text")))))));



CREATE POLICY "assignments_update" ON "public"."assignments" FOR UPDATE USING ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignments"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



ALTER TABLE "public"."attendance_patterns" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "attendance_patterns_select" ON "public"."attendance_patterns" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role", 'principal'::"public"."app_role"])) AND ("ur"."tenant_id" = "attendance_patterns"."tenant_id")))));



CREATE POLICY "attendance_patterns_service_all" ON "public"."attendance_patterns" TO "service_role" USING (true) WITH CHECK (true);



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



ALTER TABLE "public"."consent_audit_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."consents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "consents_user_isolation" ON "public"."consents" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."contract_overrides" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "contract_overrides_tenant_isolation" ON "public"."contract_overrides" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."conversation_messages" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "conversations_access" ON "public"."parent_teacher_conversations" USING ((("parent_id" = ( SELECT "auth"."uid"() AS "uid")) OR ("teacher_id" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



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



CREATE POLICY "criteria_manage" ON "public"."rubric_criteria" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."grading_rubrics" "gr"
  WHERE (("gr"."id" = "rubric_criteria"."rubric_id") AND (("gr"."created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
           FROM "public"."user_roles" "ur"
          WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "gr"."tenant_id")))))))));



CREATE POLICY "criteria_select" ON "public"."rubric_criteria" FOR SELECT TO "authenticated" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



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



ALTER TABLE "public"."early_warning_indicators" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."email_otps" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "email_otps_own_select" ON "public"."email_otps" FOR SELECT TO "authenticated" USING (("email" = (( SELECT "users"."email"
   FROM "auth"."users"
  WHERE ("users"."id" = ( SELECT "auth"."uid"() AS "uid"))))::"text"));



CREATE POLICY "email_otps_service_role" ON "public"."email_otps" TO "service_role" USING (true) WITH CHECK (true);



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



ALTER TABLE "public"."expense_approvals" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "expense_approvals_tenant_isolation" ON "public"."expense_approvals" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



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



ALTER TABLE "public"."fee_reminder_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "fee_reminder_logs_service_insert" ON "public"."fee_reminder_logs" FOR INSERT TO "service_role" WITH CHECK (true);



CREATE POLICY "fee_reminder_logs_service_update" ON "public"."fee_reminder_logs" FOR UPDATE TO "service_role" USING (true);



CREATE POLICY "fee_reminder_logs_tenant_isolation" ON "public"."fee_reminder_logs" USING (("tenant_id" = "public"."current_tenant_id"()));



ALTER TABLE "public"."fee_reminder_rules" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "fee_reminder_rules_modify" ON "public"."fee_reminder_rules" USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'finance'::"public"."app_role"])) AND ("ur"."tenant_id" = "fee_reminder_rules"."tenant_id")))));



CREATE POLICY "fee_reminder_rules_select" ON "public"."fee_reminder_rules" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'finance'::"public"."app_role"])) AND ("ur"."tenant_id" = "fee_reminder_rules"."tenant_id")))));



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



ALTER TABLE "public"."grade_trends" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grade_trends_select" ON "public"."grade_trends" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role", 'principal'::"public"."app_role"])) AND ("ur"."tenant_id" = "grade_trends"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM ("public"."parent_student_links" "psl"
     JOIN "public"."parents" "p" ON (("p"."id" = "psl"."parent_id")))
  WHERE (("psl"."student_id" = "grade_trends"."student_id") AND ("p"."profile_id" = ( SELECT "auth"."uid"() AS "uid")))))));



CREATE POLICY "grade_trends_service_all" ON "public"."grade_trends" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."grades" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "grades_tenant_isolation" ON "public"."grades" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."grading_rubrics" ENABLE ROW LEVEL SECURITY;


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



ALTER TABLE "public"."impersonation_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."impersonation_sessions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "impersonation_sessions_tenant_isolation" ON "public"."impersonation_sessions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."import_audit_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_audit_log_isolation" ON "public"."import_audit_log" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."import_history" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_history_isolation" ON "public"."import_history" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."import_idempotency_keys" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_idempotency_keys_tenant_isolation" ON "public"."import_idempotency_keys" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."import_locks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_locks_tenant_isolation" ON "public"."import_locks" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."import_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "import_logs_tenant_isolation" ON "public"."import_logs" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."institutional_domains" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "institutional_domains_tenant_isolation" ON "public"."institutional_domains" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."integration_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "integration_logs_tenant_isolation" ON "public"."integration_logs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."integration_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "integration_settings_tenant_isolation" ON "public"."integration_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."inventory_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "inventory_items_tenant_isolation" ON "public"."inventory_items" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."invitations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "invitations_access" ON "public"."invitations" USING (((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'platform_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "invitations"."tenant_id")))) OR ("token" IS NOT NULL)));



ALTER TABLE "public"."invoice_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "invoice_items_admin_all" ON "public"."invoice_items" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "invoice_items_auth_read" ON "public"."invoice_items" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."invoice_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "invoice_templates_tenant_isolation" ON "public"."invoice_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."invoices" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "invoices_tenant_isolation" ON "public"."invoices" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."leave_requests" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "leave_requests_tenant_isolation" ON "public"."leave_requests" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "levels_manage" ON "public"."rubric_levels" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."rubric_criteria" "rc"
     JOIN "public"."grading_rubrics" "gr" ON (("gr"."id" = "rc"."rubric_id")))
  WHERE (("rc"."id" = "rubric_levels"."criteria_id") AND (("gr"."created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
           FROM "public"."user_roles" "ur"
          WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "gr"."tenant_id")))))))));



CREATE POLICY "levels_select" ON "public"."rubric_levels" FOR SELECT TO "authenticated" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."library_books" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_books_tenant_isolation" ON "public"."library_books" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."library_checkouts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_checkouts_tenant_isolation" ON "public"."library_checkouts" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."library_transactions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_transactions_tenant_isolation" ON "public"."library_transactions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."materials" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "materials_tenant_isolation" ON "public"."materials" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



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



ALTER TABLE "public"."message_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "message_templates_modify" ON "public"."message_templates" USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role"])) AND ("ur"."tenant_id" = "message_templates"."tenant_id")))));



CREATE POLICY "message_templates_select" ON "public"."message_templates" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."tenant_id" = "message_templates"."tenant_id")))));



ALTER TABLE "public"."messages" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "messages_access" ON "public"."conversation_messages" USING (((EXISTS ( SELECT 1
   FROM "public"."parent_teacher_conversations" "c"
  WHERE (("c"."id" = "conversation_messages"."conversation_id") AND (("c"."parent_id" = ( SELECT "auth"."uid"() AS "uid")) OR ("c"."teacher_id" = ( SELECT "auth"."uid"() AS "uid")))))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "messages_tenant_isolation" ON "public"."messages" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."mfa_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "mfa_settings_tenant_isolation" ON "public"."mfa_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."mpesa_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "mpesa_settings_tenant_isolation" ON "public"."mpesa_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."mtn_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "mtn_settings_tenant_isolation" ON "public"."mtn_settings" USING (("tenant_id" IN ( SELECT "user_roles"."tenant_id"
   FROM "public"."user_roles"
  WHERE (("user_roles"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("user_roles"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role"]))))));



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


CREATE POLICY "notifications_own" ON "public"."notifications" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."offline_pack_downloads" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "offline_pack_downloads_access" ON "public"."offline_pack_downloads" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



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



ALTER TABLE "public"."parent_student_relationships" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "parent_student_relationships_tenant_isolation" ON "public"."parent_student_relationships" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."parent_teacher_conversations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."parent_verifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "parent_verifications_admin_all" ON "public"."parent_verifications" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "parent_verifications_auth_read" ON "public"."parent_verifications" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."parental_consents" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."parents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "parents_tenant_isolation" ON "public"."parents" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."payment_gateway_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payment_gateway_settings_tenant" ON "public"."payment_gateway_settings" USING (("tenant_id" IN ( SELECT "user_roles"."tenant_id"
   FROM "public"."user_roles"
  WHERE (("user_roles"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("user_roles"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role"]))))));



ALTER TABLE "public"."payment_gateways" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payment_gateways_tenant_isolation" ON "public"."payment_gateways" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."payment_plans" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "payment_plans_tenant_isolation" ON "public"."payment_plans" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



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



ALTER TABLE "public"."platform_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "platform_settings_access" ON "public"."platform_settings" FOR SELECT USING (true);



CREATE POLICY "platform_settings_manage" ON "public"."platform_settings" USING ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."policy_template_distributions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "policy_template_distributions_access" ON "public"."policy_template_distributions" USING ((("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))) OR ("template_id" IN ( SELECT "pt"."id"
   FROM "public"."policy_templates" "pt"
  WHERE ("pt"."organization_id" IN ( SELECT "org_users"."organization_id"
           FROM "public"."org_users"
          WHERE ("org_users"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))))));



ALTER TABLE "public"."policy_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "policy_templates_org_access" ON "public"."policy_templates" USING (("organization_id" IN ( SELECT "org_users"."organization_id"
   FROM "public"."org_users"
  WHERE ("org_users"."user_id" = ( SELECT "auth"."uid"() AS "uid")))));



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



ALTER TABLE "public"."program_credit_requirements" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."programs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "programs_tenant_isolation" ON "public"."programs" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."pwa_installations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "pwa_installations_own" ON "public"."pwa_installations" USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) OR ("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid"))))));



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



CREATE POLICY "reminder_rules_manage" ON "public"."assignment_reminder_rules" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."assignments" "a"
  WHERE (("a"."id" = "assignment_reminder_rules"."assignment_id") AND ("a"."created_by" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "reminder_rules_select" ON "public"."assignment_reminder_rules" FOR SELECT TO "authenticated" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."reminder_schedule" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "reminder_schedule_tenant_isolation" ON "public"."reminder_schedule" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



CREATE POLICY "reminders_sent_select" ON "public"."assignment_reminders_sent" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignment_reminders_sent"."tenant_id")))));



ALTER TABLE "public"."report_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "report_templates_modify" ON "public"."report_templates" USING ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "report_templates"."tenant_id"))))));



CREATE POLICY "report_templates_select" ON "public"."report_templates" FOR SELECT USING ((("is_public" = true) OR ("created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role"])) AND ("ur"."tenant_id" = "report_templates"."tenant_id"))))));



ALTER TABLE "public"."resource_permissions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "resource_permissions_manage" ON "public"."resource_permissions" USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role"])) AND ("ur"."tenant_id" = "resource_permissions"."tenant_id")))));



CREATE POLICY "resource_permissions_select" ON "public"."resource_permissions" FOR SELECT USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."resource_usage_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "resource_usage_log_insert" ON "public"."resource_usage_log" FOR INSERT WITH CHECK (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "resource_usage_log_select" ON "public"."resource_usage_log" FOR SELECT USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role"])) AND ("ur"."tenant_id" = "resource_usage_log"."tenant_id"))))));



ALTER TABLE "public"."risk_alerts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "risk_alerts_select" ON "public"."risk_alerts" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role", 'principal'::"public"."app_role"])) AND ("ur"."tenant_id" = "risk_alerts"."tenant_id")))));



CREATE POLICY "risk_alerts_service_all" ON "public"."risk_alerts" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "risk_alerts_update" ON "public"."risk_alerts" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role", 'principal'::"public"."app_role"])) AND ("ur"."tenant_id" = "risk_alerts"."tenant_id")))));



ALTER TABLE "public"."risk_prediction_history" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "risk_scores_select" ON "public"."student_risk_scores" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role", 'principal'::"public"."app_role"])) AND ("ur"."tenant_id" = "student_risk_scores"."tenant_id")))));



CREATE POLICY "risk_scores_service_all" ON "public"."student_risk_scores" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."role_assignment_audit" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "role_assignment_audit_admin_view" ON "public"."role_assignment_audit" FOR SELECT USING (("tenant_id" IN ( SELECT "user_roles"."tenant_id"
   FROM "public"."user_roles"
  WHERE (("user_roles"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("user_roles"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'platform_admin'::"public"."app_role"]))))));



CREATE POLICY "role_assignment_audit_service_insert" ON "public"."role_assignment_audit" FOR INSERT TO "service_role" WITH CHECK (true);



ALTER TABLE "public"."role_context" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."role_descriptions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "role_descriptions_admin_all" ON "public"."role_descriptions" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "role_descriptions_auth_read" ON "public"."role_descriptions" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."role_permissions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "role_permissions_admin_all" ON "public"."role_permissions" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "role_permissions_auth_read" ON "public"."role_permissions" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."route_stops" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "route_stops_tenant_isolation" ON "public"."route_stops" USING (("tenant_id" = "public"."current_tenant_id"()));



ALTER TABLE "public"."rubric_criteria" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."rubric_levels" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "rubric_scores_manage" ON "public"."submission_rubric_scores" TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."assignment_submissions" "sub"
     JOIN "public"."assignments" "a" ON (("a"."id" = "sub"."assignment_id")))
  WHERE (("sub"."id" = "submission_rubric_scores"."submission_id") AND (("a"."created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
           FROM "public"."user_roles" "ur"
          WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'exam_officer'::"public"."app_role"])) AND ("ur"."tenant_id" = "sub"."tenant_id")))))))));



CREATE POLICY "rubric_scores_select" ON "public"."submission_rubric_scores" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM ("public"."assignment_submissions" "sub"
     JOIN "public"."students" "s" ON (("s"."id" = "sub"."student_id")))
  WHERE (("sub"."id" = "submission_rubric_scores"."submission_id") AND (("s"."profile_id" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
           FROM "public"."user_roles" "ur"
          WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'exam_officer'::"public"."app_role"])) AND ("ur"."tenant_id" = "sub"."tenant_id")))))))));



CREATE POLICY "rubrics_delete_owner" ON "public"."grading_rubrics" FOR DELETE TO "authenticated" USING ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "grading_rubrics"."tenant_id"))))));



CREATE POLICY "rubrics_insert_teacher" ON "public"."grading_rubrics" FOR INSERT TO "authenticated" WITH CHECK ((("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))) AND (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'exam_officer'::"public"."app_role"])))))));



CREATE POLICY "rubrics_select_tenant" ON "public"."grading_rubrics" FOR SELECT TO "authenticated" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "rubrics_update_owner" ON "public"."grading_rubrics" FOR UPDATE TO "authenticated" USING ((("created_by" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['hod'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role", 'school_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "grading_rubrics"."tenant_id"))))));



ALTER TABLE "public"."schedule_slots" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "schedule_slots_tenant_isolation" ON "public"."schedule_slots" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."scholarships" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "scholarships_tenant_isolation" ON "public"."scholarships" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."schools" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "schools_tenant_isolation" ON "public"."schools" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."seasonal_risk_factors" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."security_audit_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "security_audit_log_isolation" ON "public"."security_audit_log" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."security_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "security_settings_tenant_isolation" ON "public"."security_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."sensitive_action_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "service_role_access_sensitive_action_log" ON "public"."sensitive_action_log" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "service_role_access_user_invitations_v2" ON "public"."user_invitations_v2" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "service_role_access_webhook_logs" ON "public"."webhook_logs" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."signup_intents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "signup_intents_admin_all" ON "public"."signup_intents" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "signup_intents_auth_read" ON "public"."signup_intents" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."sms_logs" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "sms_logs_tenant_isolation" ON "public"."sms_logs" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."sms_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "sms_settings_tenant_isolation" ON "public"."sms_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."sso_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "sso_settings_tenant_isolation" ON "public"."sso_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."staff" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."staff_assignments" ENABLE ROW LEVEL SECURITY;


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



ALTER TABLE "public"."student_course_enrollments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_documents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_documents_tenant_isolation" ON "public"."student_documents" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_fees" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_fees_tenant_isolation" ON "public"."student_fees" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_gpa_records" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_guardians" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_guardians_admin_all" ON "public"."student_guardians" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "student_guardians_auth_read" ON "public"."student_guardians" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."student_hostel" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_hostel_tenant_isolation" ON "public"."student_hostel" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_interventions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_pin_verification" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_pin_verification_admin_all" ON "public"."student_pin_verification" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "student_pin_verification_auth_read" ON "public"."student_pin_verification" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."student_risk_scores" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_scholarships" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_scholarships_tenant_isolation" ON "public"."student_scholarships" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_subject_enrollment" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."student_transfers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_transfers_tenant_isolation" ON "public"."student_transfers" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."student_transport" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "student_transport_parent_view" ON "public"."student_transport" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."parent_student_links" "psl"
     JOIN "public"."parents" "p" ON (("p"."id" = "psl"."parent_id")))
  WHERE (("psl"."student_id" = "student_transport"."student_id") AND ("p"."profile_id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "student_transport_tenant_isolation" ON "public"."student_transport" USING (("tenant_id" = "public"."current_tenant_id"()));



ALTER TABLE "public"."students" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "students_tenant_isolation" ON "public"."students" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."subject_catalog" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subject_catalog_tenant_isolation" ON "public"."subject_catalog" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."subject_option_groups" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "subject_option_groups_tenant_isolation" ON "public"."subject_option_groups" USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."submission_files" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "submission_files_modify" ON "public"."submission_files" USING (((EXISTS ( SELECT 1
   FROM ("public"."assignment_submissions" "s"
     JOIN "public"."students" "st" ON (("st"."id" = "s"."student_id")))
  WHERE (("s"."id" = "submission_files"."submission_id") AND ("st"."profile_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("s"."status" <> ALL (ARRAY['graded'::"public"."submission_status", 'returned'::"public"."submission_status"]))))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "submission_files_own" ON "public"."submission_files" USING ((("uploaded_by" = ( SELECT "auth"."uid"() AS "uid")) OR ("tenant_id" IN ( SELECT "user_roles"."tenant_id"
   FROM "public"."user_roles"
  WHERE (("user_roles"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("user_roles"."role" = ANY (ARRAY['teacher'::"public"."app_role", 'principal'::"public"."app_role", 'admin'::"public"."app_role"])))))));



CREATE POLICY "submission_files_select" ON "public"."submission_files" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM ("public"."assignment_submissions" "s"
     JOIN "public"."students" "st" ON (("st"."id" = "s"."student_id")))
  WHERE (("s"."id" = "submission_files"."submission_id") AND ("st"."profile_id" = ( SELECT "auth"."uid"() AS "uid"))))) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role", 'exam_officer'::"public"."app_role"])) AND ("ur"."tenant_id" = "submission_files"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



ALTER TABLE "public"."submission_rubric_scores" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "submissions_insert" ON "public"."assignment_submissions" FOR INSERT WITH CHECK ((("student_id" IN ( SELECT "students"."id"
   FROM "public"."students"
  WHERE ("students"."profile_id" = ( SELECT "auth"."uid"() AS "uid")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "submissions_select" ON "public"."assignment_submissions" FOR SELECT USING ((("student_id" IN ( SELECT "students"."id"
   FROM "public"."students"
  WHERE ("students"."profile_id" = ( SELECT "auth"."uid"() AS "uid")))) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role", 'exam_officer'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignment_submissions"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



CREATE POLICY "submissions_update" ON "public"."assignment_submissions" FOR UPDATE USING (((("student_id" IN ( SELECT "students"."id"
   FROM "public"."students"
  WHERE ("students"."profile_id" = ( SELECT "auth"."uid"() AS "uid")))) AND ("status" <> ALL (ARRAY['graded'::"public"."submission_status", 'returned'::"public"."submission_status"]))) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'principal'::"public"."app_role", 'hod'::"public"."app_role", 'teacher'::"public"."app_role"])) AND ("ur"."tenant_id" = "assignment_submissions"."tenant_id")))) OR (EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid"))))));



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



ALTER TABLE "public"."substitute_assignments" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "substitute_assignments_tenant_isolation" ON "public"."substitute_assignments" USING (("tenant_id" = "public"."current_tenant_id"()));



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



CREATE POLICY "tenant_isolation_consent_audit" ON "public"."consent_audit_log" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_course_enrollments" ON "public"."student_course_enrollments" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_gpa_records" ON "public"."student_gpa_records" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_impersonation" ON "public"."impersonation_logs" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_interventions" ON "public"."student_interventions" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_parental_consents" ON "public"."parental_consents" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_program_credits" ON "public"."program_credit_requirements" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_risk_history" ON "public"."risk_prediction_history" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_role_context" ON "public"."role_context" USING (("tenant_id" = ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "tenant_isolation_seasonal_factors" ON "public"."seasonal_risk_factors" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_sensitive_action_log" ON "public"."sensitive_action_log" USING (("tenant_id" = ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "tenant_isolation_staff_assignments" ON "public"."staff_assignments" USING (("tenant_id" = ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "tenant_isolation_student_subject_enrollment" ON "public"."student_subject_enrollment" USING (("tenant_id" = ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "tenant_isolation_transcript_requests" ON "public"."transcript_requests" USING (("tenant_id" = "public"."current_tenant_id"()));



CREATE POLICY "tenant_isolation_warnings" ON "public"."early_warning_indicators" USING (("tenant_id" = "public"."current_tenant_id"()));



ALTER TABLE "public"."tenant_plans" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_plans_tenant_isolation" ON "public"."tenant_plans" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenant_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_settings_manage" ON "public"."tenant_settings" USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "tenant_settings"."tenant_id")))));



CREATE POLICY "tenant_settings_select" ON "public"."tenant_settings" FOR SELECT USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenant_subscription" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_subscription_tenant_isolation" ON "public"."tenant_subscription" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."tenant_usage" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenant_usage_service_write" ON "public"."tenant_usage" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "tenant_usage_tenant_read" ON "public"."tenant_usage" FOR SELECT USING (("tenant_id" IN ( SELECT "profiles"."tenant_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = ( SELECT "auth"."uid"() AS "uid")))));



ALTER TABLE "public"."tenants" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenants_auth_read" ON "public"."tenants" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."tenants_registry" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tenants_registry_manage" ON "public"."tenants_registry" USING ((EXISTS ( SELECT 1
   FROM "public"."platform_admins"
  WHERE ("platform_admins"."user_id" = ( SELECT "auth"."uid"() AS "uid")))));



CREATE POLICY "tenants_registry_select" ON "public"."tenants_registry" FOR SELECT USING (true);



ALTER TABLE "public"."terms" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "terms_tenant_isolation" ON "public"."terms" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."timetable_conflicts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "timetable_conflicts_access" ON "public"."timetable_conflicts" USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role", 'teacher'::"public"."app_role", 'principal'::"public"."app_role"])) AND ("ur"."tenant_id" = "timetable_conflicts"."tenant_id")))));



ALTER TABLE "public"."timetable_slots" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "timetable_slots_tenant_isolation" ON "public"."timetable_slots" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."timetable_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "timetable_templates_tenant_isolation" ON "public"."timetable_templates" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."transcript_requests" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."translations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "translations_tenant_isolation" ON "public"."translations" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."transport_routes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "transport_routes_tenant_isolation" ON "public"."transport_routes" USING (("tenant_id" = "public"."current_tenant_id"()));



ALTER TABLE "public"."upgrade_requests" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "upgrade_requests_tenant_isolation" ON "public"."upgrade_requests" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."usage_counters" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "usage_counters_tenant_isolation" ON "public"."usage_counters" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."usage_events" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "usage_events_tenant_isolation" ON "public"."usage_events" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."usage_snapshots_daily" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "usage_snapshots_daily_isolation" ON "public"."usage_snapshots_daily" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."user_2fa" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_2fa_own" ON "public"."user_2fa" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_accessibility_preferences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_accessibility_preferences_user_isolation" ON "public"."user_accessibility_preferences" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_identity" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_identity_user_isolation" ON "public"."user_identity" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_invitations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_invitations_access" ON "public"."user_invitations" USING (((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'school_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "user_invitations"."tenant_id")))) OR ("email" = (( SELECT "users"."email"
   FROM "auth"."users"
  WHERE ("users"."id" = ( SELECT "auth"."uid"() AS "uid"))))::"text")));



ALTER TABLE "public"."user_invitations_v2" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_invitations_v2_modify" ON "public"."user_invitations_v2" USING ((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'platform_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "user_invitations_v2"."tenant_id")))));



CREATE POLICY "user_invitations_v2_select" ON "public"."user_invitations_v2" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'owner'::"public"."app_role", 'principal'::"public"."app_role", 'platform_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "user_invitations_v2"."tenant_id")))) OR (("status" = 'pending'::"text") AND ("expires_at" > "now"()))));



ALTER TABLE "public"."user_locale_preferences" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_locale_preferences_user_isolation" ON "public"."user_locale_preferences" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_mfa" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_mfa_user_isolation" ON "public"."user_mfa" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_roles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_roles_own_access" ON "public"."user_roles" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "user_roles_service_access" ON "public"."user_roles" TO "service_role" USING (true) WITH CHECK (true);



ALTER TABLE "public"."user_schools" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_schools_user_isolation" ON "public"."user_schools" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."user_security_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_security_settings_modify" ON "public"."user_security_settings" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "user_security_settings_select" ON "public"."user_security_settings" FOR SELECT USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'school_admin'::"public"."app_role", 'finance'::"public"."app_role", 'platform_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "user_security_settings"."tenant_id"))))));



ALTER TABLE "public"."user_sessions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "user_sessions_modify" ON "public"."user_sessions" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



CREATE POLICY "user_sessions_select" ON "public"."user_sessions" FOR SELECT USING ((("user_id" = ( SELECT "auth"."uid"() AS "uid")) OR (EXISTS ( SELECT 1
   FROM "public"."user_roles" "ur"
  WHERE (("ur"."user_id" = ( SELECT "auth"."uid"() AS "uid")) AND ("ur"."role" = ANY (ARRAY['admin'::"public"."app_role", 'platform_admin'::"public"."app_role"])) AND ("ur"."tenant_id" = "user_sessions"."tenant_id"))))));



ALTER TABLE "public"."username_identities" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "username_identities_service_access" ON "public"."username_identities" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "username_identities_user_access" ON "public"."username_identities" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."webauthn_challenges" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "webauthn_challenges_own" ON "public"."webauthn_challenges" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."webauthn_credentials" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "webauthn_credentials_own" ON "public"."webauthn_credentials" USING (("user_id" = ( SELECT "auth"."uid"() AS "uid")));



ALTER TABLE "public"."webhook_deliveries" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "webhook_deliveries_admin_all" ON "public"."webhook_deliveries" TO "service_role" USING (true) WITH CHECK (true);



CREATE POLICY "webhook_deliveries_platform_admin" ON "public"."webhook_deliveries" USING ("public"."is_platform_admin"());



ALTER TABLE "public"."webhook_endpoints" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "webhook_endpoints_isolation" ON "public"."webhook_endpoints" USING ((("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")) OR ( SELECT "public"."is_platform_admin"() AS "is_platform_admin")));



ALTER TABLE "public"."webhook_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."whatsapp_settings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "whatsapp_settings_tenant_isolation" ON "public"."whatsapp_settings" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



ALTER TABLE "public"."workflow_executions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "workflow_executions_tenant_isolation" ON "public"."workflow_executions" USING (("tenant_id" = ( SELECT "public"."current_tenant_id"() AS "current_tenant_id")));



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



GRANT ALL ON FUNCTION "public"."calculate_ml_risk_features"("p_student_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_ml_risk_features"("p_student_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_ml_risk_features"("p_student_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_rubric_score"("p_submission_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_rubric_score"("p_submission_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_rubric_score"("p_submission_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_student_gpa"("p_student_id" "uuid", "p_term_id" "uuid", "p_gpa_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_student_gpa"("p_student_id" "uuid", "p_term_id" "uuid", "p_gpa_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_student_gpa"("p_student_id" "uuid", "p_term_id" "uuid", "p_gpa_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."calculate_student_risk_score"("p_student_id" "uuid", "p_term_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."calculate_student_risk_score"("p_student_id" "uuid", "p_term_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."calculate_student_risk_score"("p_student_id" "uuid", "p_term_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_and_increment_quota_atomic"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."check_and_increment_quota_atomic"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_and_increment_quota_atomic"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."check_function_exists"("p_function_name" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."check_function_exists"("p_function_name" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_function_exists"("p_function_name" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."check_quota_available"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."check_quota_available"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_quota_available"("p_tenant_id" "uuid", "p_counter_key" "text", "p_increment" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_endpoint_key" "text", "p_scope_id" "text", "p_scope_type" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_endpoint_key" "text", "p_scope_id" "text", "p_scope_type" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_rate_limit"("p_endpoint_key" "text", "p_scope_id" "text", "p_scope_type" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_term_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_term_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_term_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_exam_id" "uuid", "p_class_section_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_exam_id" "uuid", "p_class_section_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."compute_mean_scores"("p_exam_id" "uuid", "p_class_section_id" "uuid") TO "service_role";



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



GRANT ALL ON FUNCTION "public"."decrement_route_passengers"("p_route_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."decrement_route_passengers"("p_route_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."decrement_route_passengers"("p_route_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."detect_attendance_patterns"("p_student_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."detect_attendance_patterns"("p_student_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."detect_attendance_patterns"("p_student_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."detect_timetable_conflicts"("p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."detect_timetable_conflicts"("p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."detect_timetable_conflicts"("p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_receipt_number"("p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."generate_receipt_number"("p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_receipt_number"("p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_class_subjects"("p_class_section_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_class_subjects"("p_class_section_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_class_subjects"("p_class_section_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_current_class"("p_student_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_current_class"("p_student_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_current_class"("p_student_id" "uuid") TO "service_role";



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



GRANT ALL ON FUNCTION "public"."get_pending_assignment_reminders"() TO "anon";
GRANT ALL ON FUNCTION "public"."get_pending_assignment_reminders"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_pending_assignment_reminders"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_staff_departments"("p_staff_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_staff_departments"("p_staff_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_staff_departments"("p_staff_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_student_assignment_status"("p_assignment_id" "uuid", "p_student_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_student_assignment_status"("p_assignment_id" "uuid", "p_student_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_student_assignment_status"("p_assignment_id" "uuid", "p_student_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_tenant_entitlements"("p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_tenant_entitlements"("p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_tenant_entitlements"("p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_tenant_entitlements_v2"("p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_tenant_entitlements_v2"("p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_tenant_entitlements_v2"("p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_user_organizations"("_user_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_user_organizations"("_user_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_user_organizations"("_user_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."grade_submission"("p_submission_id" "uuid", "p_score" numeric, "p_grade" "text", "p_feedback" "text", "p_return_to_student" boolean) TO "anon";
GRANT ALL ON FUNCTION "public"."grade_submission"("p_submission_id" "uuid", "p_score" numeric, "p_grade" "text", "p_feedback" "text", "p_return_to_student" boolean) TO "authenticated";
GRANT ALL ON FUNCTION "public"."grade_submission"("p_submission_id" "uuid", "p_score" numeric, "p_grade" "text", "p_feedback" "text", "p_return_to_student" boolean) TO "service_role";



GRANT ALL ON FUNCTION "public"."grade_to_points"("letter_grade" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."grade_to_points"("letter_grade" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."grade_to_points"("letter_grade" "text") TO "service_role";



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



GRANT ALL ON FUNCTION "public"."increment_route_passengers"("p_route_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."increment_route_passengers"("p_route_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_route_passengers"("p_route_id" "uuid") TO "service_role";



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



GRANT ALL ON FUNCTION "public"."log_consent_change"() TO "anon";
GRANT ALL ON FUNCTION "public"."log_consent_change"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."log_consent_change"() TO "service_role";



GRANT ALL ON FUNCTION "public"."lookup_user_by_username"("p_username" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."lookup_user_by_username"("p_username" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."lookup_user_by_username"("p_username" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."notify_hod_assignment"("p_assigned_by_name" "text", "p_department_id" "uuid", "p_department_name" "text", "p_new_hod_id" "uuid", "p_old_hod_id" "uuid", "p_school_id" "uuid", "p_tenant_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."notify_hod_assignment"("p_assigned_by_name" "text", "p_department_id" "uuid", "p_department_name" "text", "p_new_hod_id" "uuid", "p_old_hod_id" "uuid", "p_school_id" "uuid", "p_tenant_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."notify_hod_assignment"("p_assigned_by_name" "text", "p_department_id" "uuid", "p_department_name" "text", "p_new_hod_id" "uuid", "p_old_hod_id" "uuid", "p_school_id" "uuid", "p_tenant_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."predict_student_risk_ml"("p_student_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."predict_student_risk_ml"("p_student_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."predict_student_risk_ml"("p_student_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."process_fee_reminders"() TO "anon";
GRANT ALL ON FUNCTION "public"."process_fee_reminders"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."process_fee_reminders"() TO "service_role";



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



GRANT ALL ON FUNCTION "public"."setup_school_admin"("p_user_id" "uuid", "p_school_name" "text", "p_school_type" "text", "p_country" "text", "p_curriculum" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."setup_school_admin"("p_user_id" "uuid", "p_school_name" "text", "p_school_type" "text", "p_country" "text", "p_curriculum" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."setup_school_admin"("p_user_id" "uuid", "p_school_name" "text", "p_school_type" "text", "p_country" "text", "p_curriculum" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."submit_assignment"("p_assignment_id" "uuid", "p_student_id" "uuid", "p_text_content" "text", "p_notes" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."submit_assignment"("p_assignment_id" "uuid", "p_student_id" "uuid", "p_text_content" "text", "p_notes" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."submit_assignment"("p_assignment_id" "uuid", "p_student_id" "uuid", "p_text_content" "text", "p_notes" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."track_usage"("p_tenant_id" "uuid", "p_feature_key" "text", "p_increment" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."track_usage"("p_tenant_id" "uuid", "p_feature_key" "text", "p_increment" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."track_usage"("p_tenant_id" "uuid", "p_feature_key" "text", "p_increment" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_whatsapp_delivery_status"("p_external_message_id" "text", "p_status" "text", "p_error_message" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."update_whatsapp_delivery_status"("p_external_message_id" "text", "p_status" "text", "p_error_message" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_whatsapp_delivery_status"("p_external_message_id" "text", "p_status" "text", "p_error_message" "text") TO "service_role";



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



GRANT ALL ON FUNCTION "public"."verify_username_password"("p_username" "text", "p_password_hash" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."verify_username_password"("p_username" "text", "p_password_hash" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."verify_username_password"("p_username" "text", "p_password_hash" "text") TO "service_role";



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



GRANT ALL ON TABLE "public"."ai_settings" TO "anon";
GRANT ALL ON TABLE "public"."ai_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_settings" TO "service_role";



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



GRANT ALL ON TABLE "public"."assignment_files" TO "anon";
GRANT ALL ON TABLE "public"."assignment_files" TO "authenticated";
GRANT ALL ON TABLE "public"."assignment_files" TO "service_role";



GRANT ALL ON TABLE "public"."assignment_reminder_rules" TO "anon";
GRANT ALL ON TABLE "public"."assignment_reminder_rules" TO "authenticated";
GRANT ALL ON TABLE "public"."assignment_reminder_rules" TO "service_role";



GRANT ALL ON TABLE "public"."assignment_reminders_sent" TO "anon";
GRANT ALL ON TABLE "public"."assignment_reminders_sent" TO "authenticated";
GRANT ALL ON TABLE "public"."assignment_reminders_sent" TO "service_role";



GRANT ALL ON TABLE "public"."assignment_submissions" TO "anon";
GRANT ALL ON TABLE "public"."assignment_submissions" TO "authenticated";
GRANT ALL ON TABLE "public"."assignment_submissions" TO "service_role";



GRANT ALL ON TABLE "public"."assignments" TO "anon";
GRANT ALL ON TABLE "public"."assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."assignments" TO "service_role";



GRANT ALL ON TABLE "public"."attendance_patterns" TO "anon";
GRANT ALL ON TABLE "public"."attendance_patterns" TO "authenticated";
GRANT ALL ON TABLE "public"."attendance_patterns" TO "service_role";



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



GRANT ALL ON TABLE "public"."consent_audit_log" TO "anon";
GRANT ALL ON TABLE "public"."consent_audit_log" TO "authenticated";
GRANT ALL ON TABLE "public"."consent_audit_log" TO "service_role";



GRANT ALL ON TABLE "public"."consents" TO "anon";
GRANT ALL ON TABLE "public"."consents" TO "authenticated";
GRANT ALL ON TABLE "public"."consents" TO "service_role";



GRANT ALL ON TABLE "public"."contract_overrides" TO "anon";
GRANT ALL ON TABLE "public"."contract_overrides" TO "authenticated";
GRANT ALL ON TABLE "public"."contract_overrides" TO "service_role";



GRANT ALL ON TABLE "public"."conversation_messages" TO "anon";
GRANT ALL ON TABLE "public"."conversation_messages" TO "authenticated";
GRANT ALL ON TABLE "public"."conversation_messages" TO "service_role";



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



GRANT ALL ON TABLE "public"."early_warning_indicators" TO "anon";
GRANT ALL ON TABLE "public"."early_warning_indicators" TO "authenticated";
GRANT ALL ON TABLE "public"."early_warning_indicators" TO "service_role";



GRANT ALL ON TABLE "public"."email_otps" TO "anon";
GRANT ALL ON TABLE "public"."email_otps" TO "authenticated";
GRANT ALL ON TABLE "public"."email_otps" TO "service_role";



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



GRANT ALL ON TABLE "public"."expense_approvals" TO "anon";
GRANT ALL ON TABLE "public"."expense_approvals" TO "authenticated";
GRANT ALL ON TABLE "public"."expense_approvals" TO "service_role";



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



GRANT ALL ON TABLE "public"."fee_reminder_logs" TO "anon";
GRANT ALL ON TABLE "public"."fee_reminder_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_reminder_logs" TO "service_role";



GRANT ALL ON TABLE "public"."fee_reminder_rules" TO "anon";
GRANT ALL ON TABLE "public"."fee_reminder_rules" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_reminder_rules" TO "service_role";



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



GRANT ALL ON TABLE "public"."grade_trends" TO "anon";
GRANT ALL ON TABLE "public"."grade_trends" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_trends" TO "service_role";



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



GRANT ALL ON TABLE "public"."impersonation_logs" TO "anon";
GRANT ALL ON TABLE "public"."impersonation_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."impersonation_logs" TO "service_role";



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



GRANT ALL ON TABLE "public"."import_logs" TO "anon";
GRANT ALL ON TABLE "public"."import_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."import_logs" TO "service_role";



GRANT ALL ON TABLE "public"."institutional_domains" TO "anon";
GRANT ALL ON TABLE "public"."institutional_domains" TO "authenticated";
GRANT ALL ON TABLE "public"."institutional_domains" TO "service_role";



GRANT ALL ON TABLE "public"."integration_logs" TO "anon";
GRANT ALL ON TABLE "public"."integration_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."integration_logs" TO "service_role";



GRANT ALL ON TABLE "public"."integration_settings" TO "anon";
GRANT ALL ON TABLE "public"."integration_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."integration_settings" TO "service_role";



GRANT ALL ON TABLE "public"."inventory_items" TO "anon";
GRANT ALL ON TABLE "public"."inventory_items" TO "authenticated";
GRANT ALL ON TABLE "public"."inventory_items" TO "service_role";



GRANT ALL ON TABLE "public"."invitations" TO "anon";
GRANT ALL ON TABLE "public"."invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."invitations" TO "service_role";



GRANT ALL ON TABLE "public"."invoice_items" TO "anon";
GRANT ALL ON TABLE "public"."invoice_items" TO "authenticated";
GRANT ALL ON TABLE "public"."invoice_items" TO "service_role";



GRANT ALL ON TABLE "public"."invoice_templates" TO "anon";
GRANT ALL ON TABLE "public"."invoice_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."invoice_templates" TO "service_role";



GRANT ALL ON TABLE "public"."invoices" TO "anon";
GRANT ALL ON TABLE "public"."invoices" TO "authenticated";
GRANT ALL ON TABLE "public"."invoices" TO "service_role";



GRANT ALL ON TABLE "public"."leave_requests" TO "anon";
GRANT ALL ON TABLE "public"."leave_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."leave_requests" TO "service_role";



GRANT ALL ON TABLE "public"."library_books" TO "anon";
GRANT ALL ON TABLE "public"."library_books" TO "authenticated";
GRANT ALL ON TABLE "public"."library_books" TO "service_role";



GRANT ALL ON TABLE "public"."library_checkouts" TO "anon";
GRANT ALL ON TABLE "public"."library_checkouts" TO "authenticated";
GRANT ALL ON TABLE "public"."library_checkouts" TO "service_role";



GRANT ALL ON TABLE "public"."library_transactions" TO "anon";
GRANT ALL ON TABLE "public"."library_transactions" TO "authenticated";
GRANT ALL ON TABLE "public"."library_transactions" TO "service_role";



GRANT ALL ON TABLE "public"."materials" TO "anon";
GRANT ALL ON TABLE "public"."materials" TO "authenticated";
GRANT ALL ON TABLE "public"."materials" TO "service_role";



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



GRANT ALL ON TABLE "public"."message_templates" TO "anon";
GRANT ALL ON TABLE "public"."message_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."message_templates" TO "service_role";



GRANT ALL ON TABLE "public"."messages" TO "anon";
GRANT ALL ON TABLE "public"."messages" TO "authenticated";
GRANT ALL ON TABLE "public"."messages" TO "service_role";



GRANT ALL ON TABLE "public"."mfa_settings" TO "anon";
GRANT ALL ON TABLE "public"."mfa_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."mfa_settings" TO "service_role";



GRANT ALL ON TABLE "public"."mpesa_settings" TO "anon";
GRANT ALL ON TABLE "public"."mpesa_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."mpesa_settings" TO "service_role";



GRANT ALL ON TABLE "public"."mtn_settings" TO "anon";
GRANT ALL ON TABLE "public"."mtn_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."mtn_settings" TO "service_role";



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



GRANT ALL ON TABLE "public"."offline_pack_downloads" TO "anon";
GRANT ALL ON TABLE "public"."offline_pack_downloads" TO "authenticated";
GRANT ALL ON TABLE "public"."offline_pack_downloads" TO "service_role";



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



GRANT ALL ON TABLE "public"."parent_student_relationships" TO "anon";
GRANT ALL ON TABLE "public"."parent_student_relationships" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_student_relationships" TO "service_role";



GRANT ALL ON TABLE "public"."parent_teacher_conversations" TO "anon";
GRANT ALL ON TABLE "public"."parent_teacher_conversations" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_teacher_conversations" TO "service_role";



GRANT ALL ON TABLE "public"."parent_verifications" TO "anon";
GRANT ALL ON TABLE "public"."parent_verifications" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_verifications" TO "service_role";



GRANT ALL ON TABLE "public"."parental_consents" TO "anon";
GRANT ALL ON TABLE "public"."parental_consents" TO "authenticated";
GRANT ALL ON TABLE "public"."parental_consents" TO "service_role";



GRANT ALL ON TABLE "public"."parents" TO "anon";
GRANT ALL ON TABLE "public"."parents" TO "authenticated";
GRANT ALL ON TABLE "public"."parents" TO "service_role";



GRANT ALL ON TABLE "public"."payment_gateway_settings" TO "anon";
GRANT ALL ON TABLE "public"."payment_gateway_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_gateway_settings" TO "service_role";



GRANT ALL ON TABLE "public"."payment_gateways" TO "anon";
GRANT ALL ON TABLE "public"."payment_gateways" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_gateways" TO "service_role";



GRANT ALL ON TABLE "public"."payment_plans" TO "anon";
GRANT ALL ON TABLE "public"."payment_plans" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_plans" TO "service_role";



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



GRANT ALL ON TABLE "public"."platform_settings" TO "anon";
GRANT ALL ON TABLE "public"."platform_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."platform_settings" TO "service_role";



GRANT ALL ON TABLE "public"."policy_template_distributions" TO "anon";
GRANT ALL ON TABLE "public"."policy_template_distributions" TO "authenticated";
GRANT ALL ON TABLE "public"."policy_template_distributions" TO "service_role";



GRANT ALL ON TABLE "public"."policy_templates" TO "anon";
GRANT ALL ON TABLE "public"."policy_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."policy_templates" TO "service_role";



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



GRANT ALL ON TABLE "public"."program_credit_requirements" TO "anon";
GRANT ALL ON TABLE "public"."program_credit_requirements" TO "authenticated";
GRANT ALL ON TABLE "public"."program_credit_requirements" TO "service_role";



GRANT ALL ON TABLE "public"."programs" TO "anon";
GRANT ALL ON TABLE "public"."programs" TO "authenticated";
GRANT ALL ON TABLE "public"."programs" TO "service_role";



GRANT ALL ON TABLE "public"."pwa_installations" TO "anon";
GRANT ALL ON TABLE "public"."pwa_installations" TO "authenticated";
GRANT ALL ON TABLE "public"."pwa_installations" TO "service_role";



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



GRANT ALL ON TABLE "public"."resource_permissions" TO "anon";
GRANT ALL ON TABLE "public"."resource_permissions" TO "authenticated";
GRANT ALL ON TABLE "public"."resource_permissions" TO "service_role";



GRANT ALL ON TABLE "public"."resource_usage_log" TO "anon";
GRANT ALL ON TABLE "public"."resource_usage_log" TO "authenticated";
GRANT ALL ON TABLE "public"."resource_usage_log" TO "service_role";



GRANT ALL ON TABLE "public"."risk_alerts" TO "anon";
GRANT ALL ON TABLE "public"."risk_alerts" TO "authenticated";
GRANT ALL ON TABLE "public"."risk_alerts" TO "service_role";



GRANT ALL ON TABLE "public"."risk_prediction_history" TO "anon";
GRANT ALL ON TABLE "public"."risk_prediction_history" TO "authenticated";
GRANT ALL ON TABLE "public"."risk_prediction_history" TO "service_role";



GRANT ALL ON TABLE "public"."role_assignment_audit" TO "anon";
GRANT ALL ON TABLE "public"."role_assignment_audit" TO "authenticated";
GRANT ALL ON TABLE "public"."role_assignment_audit" TO "service_role";



GRANT ALL ON TABLE "public"."role_context" TO "anon";
GRANT ALL ON TABLE "public"."role_context" TO "authenticated";
GRANT ALL ON TABLE "public"."role_context" TO "service_role";



GRANT ALL ON TABLE "public"."role_descriptions" TO "anon";
GRANT ALL ON TABLE "public"."role_descriptions" TO "authenticated";
GRANT ALL ON TABLE "public"."role_descriptions" TO "service_role";



GRANT ALL ON TABLE "public"."role_permissions" TO "anon";
GRANT ALL ON TABLE "public"."role_permissions" TO "authenticated";
GRANT ALL ON TABLE "public"."role_permissions" TO "service_role";



GRANT ALL ON TABLE "public"."route_stops" TO "anon";
GRANT ALL ON TABLE "public"."route_stops" TO "authenticated";
GRANT ALL ON TABLE "public"."route_stops" TO "service_role";



GRANT ALL ON TABLE "public"."rubric_criteria" TO "anon";
GRANT ALL ON TABLE "public"."rubric_criteria" TO "authenticated";
GRANT ALL ON TABLE "public"."rubric_criteria" TO "service_role";



GRANT ALL ON TABLE "public"."rubric_levels" TO "anon";
GRANT ALL ON TABLE "public"."rubric_levels" TO "authenticated";
GRANT ALL ON TABLE "public"."rubric_levels" TO "service_role";



GRANT ALL ON TABLE "public"."schedule_slots" TO "anon";
GRANT ALL ON TABLE "public"."schedule_slots" TO "authenticated";
GRANT ALL ON TABLE "public"."schedule_slots" TO "service_role";



GRANT ALL ON TABLE "public"."scholarships" TO "anon";
GRANT ALL ON TABLE "public"."scholarships" TO "authenticated";
GRANT ALL ON TABLE "public"."scholarships" TO "service_role";



GRANT ALL ON TABLE "public"."schools" TO "anon";
GRANT ALL ON TABLE "public"."schools" TO "authenticated";
GRANT ALL ON TABLE "public"."schools" TO "service_role";



GRANT ALL ON TABLE "public"."seasonal_risk_factors" TO "anon";
GRANT ALL ON TABLE "public"."seasonal_risk_factors" TO "authenticated";
GRANT ALL ON TABLE "public"."seasonal_risk_factors" TO "service_role";



GRANT ALL ON TABLE "public"."security_audit_log" TO "anon";
GRANT ALL ON TABLE "public"."security_audit_log" TO "authenticated";
GRANT ALL ON TABLE "public"."security_audit_log" TO "service_role";



GRANT ALL ON TABLE "public"."security_settings" TO "anon";
GRANT ALL ON TABLE "public"."security_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."security_settings" TO "service_role";



GRANT ALL ON TABLE "public"."sensitive_action_log" TO "anon";
GRANT ALL ON TABLE "public"."sensitive_action_log" TO "authenticated";
GRANT ALL ON TABLE "public"."sensitive_action_log" TO "service_role";



GRANT ALL ON TABLE "public"."signup_intents" TO "anon";
GRANT ALL ON TABLE "public"."signup_intents" TO "authenticated";
GRANT ALL ON TABLE "public"."signup_intents" TO "service_role";



GRANT ALL ON TABLE "public"."sms_logs" TO "anon";
GRANT ALL ON TABLE "public"."sms_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."sms_logs" TO "service_role";



GRANT ALL ON TABLE "public"."sms_settings" TO "anon";
GRANT ALL ON TABLE "public"."sms_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."sms_settings" TO "service_role";



GRANT ALL ON TABLE "public"."sso_settings" TO "anon";
GRANT ALL ON TABLE "public"."sso_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."sso_settings" TO "service_role";



GRANT ALL ON TABLE "public"."staff" TO "anon";
GRANT ALL ON TABLE "public"."staff" TO "authenticated";
GRANT ALL ON TABLE "public"."staff" TO "service_role";



GRANT ALL ON TABLE "public"."staff_assignments" TO "anon";
GRANT ALL ON TABLE "public"."staff_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."staff_assignments" TO "service_role";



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



GRANT ALL ON TABLE "public"."student_course_enrollments" TO "anon";
GRANT ALL ON TABLE "public"."student_course_enrollments" TO "authenticated";
GRANT ALL ON TABLE "public"."student_course_enrollments" TO "service_role";



GRANT ALL ON TABLE "public"."student_documents" TO "anon";
GRANT ALL ON TABLE "public"."student_documents" TO "authenticated";
GRANT ALL ON TABLE "public"."student_documents" TO "service_role";



GRANT ALL ON TABLE "public"."student_fees" TO "anon";
GRANT ALL ON TABLE "public"."student_fees" TO "authenticated";
GRANT ALL ON TABLE "public"."student_fees" TO "service_role";



GRANT ALL ON TABLE "public"."student_gpa_records" TO "anon";
GRANT ALL ON TABLE "public"."student_gpa_records" TO "authenticated";
GRANT ALL ON TABLE "public"."student_gpa_records" TO "service_role";



GRANT ALL ON TABLE "public"."student_guardians" TO "anon";
GRANT ALL ON TABLE "public"."student_guardians" TO "authenticated";
GRANT ALL ON TABLE "public"."student_guardians" TO "service_role";



GRANT ALL ON TABLE "public"."student_hostel" TO "anon";
GRANT ALL ON TABLE "public"."student_hostel" TO "authenticated";
GRANT ALL ON TABLE "public"."student_hostel" TO "service_role";



GRANT ALL ON TABLE "public"."student_interventions" TO "anon";
GRANT ALL ON TABLE "public"."student_interventions" TO "authenticated";
GRANT ALL ON TABLE "public"."student_interventions" TO "service_role";



GRANT ALL ON TABLE "public"."student_pin_verification" TO "anon";
GRANT ALL ON TABLE "public"."student_pin_verification" TO "authenticated";
GRANT ALL ON TABLE "public"."student_pin_verification" TO "service_role";



GRANT ALL ON TABLE "public"."student_risk_scores" TO "anon";
GRANT ALL ON TABLE "public"."student_risk_scores" TO "authenticated";
GRANT ALL ON TABLE "public"."student_risk_scores" TO "service_role";



GRANT ALL ON TABLE "public"."student_scholarships" TO "anon";
GRANT ALL ON TABLE "public"."student_scholarships" TO "authenticated";
GRANT ALL ON TABLE "public"."student_scholarships" TO "service_role";



GRANT ALL ON TABLE "public"."student_subject_enrollment" TO "anon";
GRANT ALL ON TABLE "public"."student_subject_enrollment" TO "authenticated";
GRANT ALL ON TABLE "public"."student_subject_enrollment" TO "service_role";



GRANT ALL ON TABLE "public"."student_transfers" TO "anon";
GRANT ALL ON TABLE "public"."student_transfers" TO "authenticated";
GRANT ALL ON TABLE "public"."student_transfers" TO "service_role";



GRANT ALL ON TABLE "public"."student_transport" TO "anon";
GRANT ALL ON TABLE "public"."student_transport" TO "authenticated";
GRANT ALL ON TABLE "public"."student_transport" TO "service_role";



GRANT ALL ON TABLE "public"."students" TO "anon";
GRANT ALL ON TABLE "public"."students" TO "authenticated";
GRANT ALL ON TABLE "public"."students" TO "service_role";



GRANT ALL ON TABLE "public"."subject_catalog" TO "anon";
GRANT ALL ON TABLE "public"."subject_catalog" TO "authenticated";
GRANT ALL ON TABLE "public"."subject_catalog" TO "service_role";



GRANT ALL ON TABLE "public"."subject_option_groups" TO "anon";
GRANT ALL ON TABLE "public"."subject_option_groups" TO "authenticated";
GRANT ALL ON TABLE "public"."subject_option_groups" TO "service_role";



GRANT ALL ON TABLE "public"."submission_files" TO "anon";
GRANT ALL ON TABLE "public"."submission_files" TO "authenticated";
GRANT ALL ON TABLE "public"."submission_files" TO "service_role";



GRANT ALL ON TABLE "public"."submission_rubric_scores" TO "anon";
GRANT ALL ON TABLE "public"."submission_rubric_scores" TO "authenticated";
GRANT ALL ON TABLE "public"."submission_rubric_scores" TO "service_role";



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



GRANT ALL ON TABLE "public"."substitute_assignments" TO "anon";
GRANT ALL ON TABLE "public"."substitute_assignments" TO "authenticated";
GRANT ALL ON TABLE "public"."substitute_assignments" TO "service_role";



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



GRANT ALL ON TABLE "public"."tenant_settings" TO "anon";
GRANT ALL ON TABLE "public"."tenant_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_settings" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_subscription" TO "anon";
GRANT ALL ON TABLE "public"."tenant_subscription" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_subscription" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_usage" TO "anon";
GRANT ALL ON TABLE "public"."tenant_usage" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_usage" TO "service_role";



GRANT ALL ON TABLE "public"."tenants" TO "anon";
GRANT ALL ON TABLE "public"."tenants" TO "authenticated";
GRANT ALL ON TABLE "public"."tenants" TO "service_role";



GRANT ALL ON TABLE "public"."tenants_registry" TO "anon";
GRANT ALL ON TABLE "public"."tenants_registry" TO "authenticated";
GRANT ALL ON TABLE "public"."tenants_registry" TO "service_role";



GRANT ALL ON TABLE "public"."terms" TO "anon";
GRANT ALL ON TABLE "public"."terms" TO "authenticated";
GRANT ALL ON TABLE "public"."terms" TO "service_role";



GRANT ALL ON TABLE "public"."timetable_conflicts" TO "anon";
GRANT ALL ON TABLE "public"."timetable_conflicts" TO "authenticated";
GRANT ALL ON TABLE "public"."timetable_conflicts" TO "service_role";



GRANT ALL ON TABLE "public"."timetable_slots" TO "anon";
GRANT ALL ON TABLE "public"."timetable_slots" TO "authenticated";
GRANT ALL ON TABLE "public"."timetable_slots" TO "service_role";



GRANT ALL ON TABLE "public"."timetable_templates" TO "anon";
GRANT ALL ON TABLE "public"."timetable_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."timetable_templates" TO "service_role";



GRANT ALL ON TABLE "public"."transcript_requests" TO "anon";
GRANT ALL ON TABLE "public"."transcript_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."transcript_requests" TO "service_role";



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



GRANT ALL ON TABLE "public"."user_2fa" TO "anon";
GRANT ALL ON TABLE "public"."user_2fa" TO "authenticated";
GRANT ALL ON TABLE "public"."user_2fa" TO "service_role";



GRANT ALL ON TABLE "public"."user_accessibility_preferences" TO "anon";
GRANT ALL ON TABLE "public"."user_accessibility_preferences" TO "authenticated";
GRANT ALL ON TABLE "public"."user_accessibility_preferences" TO "service_role";



GRANT ALL ON TABLE "public"."user_identity" TO "anon";
GRANT ALL ON TABLE "public"."user_identity" TO "authenticated";
GRANT ALL ON TABLE "public"."user_identity" TO "service_role";



GRANT ALL ON TABLE "public"."user_invitations" TO "anon";
GRANT ALL ON TABLE "public"."user_invitations" TO "authenticated";
GRANT ALL ON TABLE "public"."user_invitations" TO "service_role";



GRANT ALL ON TABLE "public"."user_invitations_v2" TO "anon";
GRANT ALL ON TABLE "public"."user_invitations_v2" TO "authenticated";
GRANT ALL ON TABLE "public"."user_invitations_v2" TO "service_role";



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



GRANT ALL ON TABLE "public"."user_security_settings" TO "anon";
GRANT ALL ON TABLE "public"."user_security_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."user_security_settings" TO "service_role";



GRANT ALL ON TABLE "public"."user_sessions" TO "anon";
GRANT ALL ON TABLE "public"."user_sessions" TO "authenticated";
GRANT ALL ON TABLE "public"."user_sessions" TO "service_role";



GRANT ALL ON TABLE "public"."username_identities" TO "anon";
GRANT ALL ON TABLE "public"."username_identities" TO "authenticated";
GRANT ALL ON TABLE "public"."username_identities" TO "service_role";



GRANT ALL ON TABLE "public"."webauthn_challenges" TO "anon";
GRANT ALL ON TABLE "public"."webauthn_challenges" TO "authenticated";
GRANT ALL ON TABLE "public"."webauthn_challenges" TO "service_role";



GRANT ALL ON TABLE "public"."webauthn_credentials" TO "anon";
GRANT ALL ON TABLE "public"."webauthn_credentials" TO "authenticated";
GRANT ALL ON TABLE "public"."webauthn_credentials" TO "service_role";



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







