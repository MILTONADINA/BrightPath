-- Phase 3.1: Predictive Analytics Migration
-- Adds: Risk scoring, attendance alerts, grade trend tracking

-- =====================================================
-- 1. Student Risk Scores Table
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."student_risk_scores" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "student_id" uuid NOT NULL REFERENCES "public"."students"("id") ON DELETE CASCADE,
    "academic_year_id" uuid REFERENCES "public"."academic_years"("id"),
    "term_id" uuid REFERENCES "public"."terms"("id"),
    
    -- Individual risk factors (0-100 scale, higher = more at risk)
    "attendance_risk" numeric(5,2) DEFAULT 0,
    "grade_risk" numeric(5,2) DEFAULT 0,
    "assignment_risk" numeric(5,2) DEFAULT 0,
    "behavior_risk" numeric(5,2) DEFAULT 0,
    
    -- Composite risk score (weighted average)
    "overall_risk_score" numeric(5,2) DEFAULT 0,
    "risk_level" text GENERATED ALWAYS AS (
        CASE 
            WHEN overall_risk_score >= 75 THEN 'critical'
            WHEN overall_risk_score >= 50 THEN 'high'
            WHEN overall_risk_score >= 25 THEN 'moderate'
            ELSE 'low'
        END
    ) STORED,
    
    -- Detailed metrics used in calculation
    "metrics" jsonb DEFAULT '{}'::jsonb,
    -- Example: {
    --   "attendance_rate": 0.72,
    --   "consecutive_absences": 5,
    --   "grade_avg": 45.5,
    --   "grade_trend": -12.3,
    --   "missing_assignments": 8,
    --   "late_submissions": 4
    -- }
    
    "calculated_at" timestamptz DEFAULT now(),
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    
    CONSTRAINT "unique_student_term_risk" UNIQUE ("student_id", "term_id")
);

ALTER TABLE "public"."student_risk_scores" OWNER TO "postgres";

-- =====================================================
-- 2. Risk Alerts Table
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."risk_alerts" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "student_id" uuid NOT NULL REFERENCES "public"."students"("id") ON DELETE CASCADE,
    "risk_score_id" uuid REFERENCES "public"."student_risk_scores"("id") ON DELETE SET NULL,
    
    "alert_type" text NOT NULL CHECK (alert_type IN (
        'attendance_pattern', 
        'grade_drop', 
        'missing_assignments', 
        'chronic_absenteeism',
        'overall_risk_increase'
    )),
    "severity" text NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
    "title" text NOT NULL,
    "description" text,
    "metrics" jsonb DEFAULT '{}'::jsonb,
    
    -- Alert lifecycle
    "status" text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'acknowledged', 'resolved', 'dismissed')),
    "acknowledged_by" uuid REFERENCES "public"."profiles"("id"),
    "acknowledged_at" timestamptz,
    "resolved_by" uuid REFERENCES "public"."profiles"("id"),
    "resolved_at" timestamptz,
    "resolution_notes" text,
    
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."risk_alerts" OWNER TO "postgres";

-- =====================================================
-- 3. Grade Trend History Table
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."grade_trends" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "student_id" uuid NOT NULL REFERENCES "public"."students"("id") ON DELETE CASCADE,
    "subject_id" uuid REFERENCES "public"."courses"("id") ON DELETE SET NULL,
    "term_id" uuid REFERENCES "public"."terms"("id"),
    
    "assessment_date" date NOT NULL,
    "assessment_type" text, -- 'exam', 'cat', 'assignment', etc.
    "score" numeric(5,2) NOT NULL,
    "max_score" numeric(5,2) DEFAULT 100,
    "percentage" numeric(5,2) GENERATED ALWAYS AS (
        CASE WHEN max_score > 0 THEN (score / max_score) * 100 ELSE 0 END
    ) STORED,
    
    -- Trend metrics (calculated per subject per student)
    "running_average" numeric(5,2),
    "trend_direction" text, -- 'up', 'down', 'stable'
    "trend_percentage" numeric(5,2), -- % change from previous assessment
    
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."grade_trends" OWNER TO "postgres";

-- =====================================================
-- 4. Attendance Pattern Detection
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."attendance_patterns" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "student_id" uuid NOT NULL REFERENCES "public"."students"("id") ON DELETE CASCADE,
    
    "pattern_type" text NOT NULL CHECK (pattern_type IN (
        'consecutive_absences',
        'frequent_monday_absences',
        'frequent_friday_absences',
        'chronic_absenteeism',
        'improving_attendance',
        'declining_attendance'
    )),
    "description" text,
    
    -- Pattern details
    "start_date" date,
    "end_date" date,
    "occurrence_count" integer DEFAULT 1,
    "metrics" jsonb DEFAULT '{}'::jsonb,
    
    -- Status
    "is_active" boolean DEFAULT true,
    "parent_notified" boolean DEFAULT false,
    "parent_notified_at" timestamptz,
    
    "detected_at" timestamptz DEFAULT now(),
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."attendance_patterns" OWNER TO "postgres";

-- =====================================================
-- 5. Indexes for Performance
-- =====================================================

CREATE INDEX IF NOT EXISTS "idx_risk_scores_tenant" ON "public"."student_risk_scores" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_risk_scores_student" ON "public"."student_risk_scores" ("student_id");
CREATE INDEX IF NOT EXISTS "idx_risk_scores_level" ON "public"."student_risk_scores" ("risk_level") WHERE "risk_level" IN ('critical', 'high');
CREATE INDEX IF NOT EXISTS "idx_risk_scores_overall" ON "public"."student_risk_scores" ("overall_risk_score" DESC);

CREATE INDEX IF NOT EXISTS "idx_risk_alerts_tenant" ON "public"."risk_alerts" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_risk_alerts_student" ON "public"."risk_alerts" ("student_id");
CREATE INDEX IF NOT EXISTS "idx_risk_alerts_status" ON "public"."risk_alerts" ("status") WHERE "status" = 'active';
CREATE INDEX IF NOT EXISTS "idx_risk_alerts_severity" ON "public"."risk_alerts" ("severity");

CREATE INDEX IF NOT EXISTS "idx_grade_trends_tenant" ON "public"."grade_trends" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_grade_trends_student" ON "public"."grade_trends" ("student_id");
CREATE INDEX IF NOT EXISTS "idx_grade_trends_date" ON "public"."grade_trends" ("assessment_date" DESC);

CREATE INDEX IF NOT EXISTS "idx_attendance_patterns_tenant" ON "public"."attendance_patterns" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_attendance_patterns_student" ON "public"."attendance_patterns" ("student_id");
CREATE INDEX IF NOT EXISTS "idx_attendance_patterns_active" ON "public"."attendance_patterns" ("is_active") WHERE "is_active" = true;

-- =====================================================
-- 6. Row Level Security Policies
-- =====================================================

ALTER TABLE "public"."student_risk_scores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."risk_alerts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."grade_trends" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."attendance_patterns" ENABLE ROW LEVEL SECURITY;

-- Risk Scores: Staff can view, system can write
CREATE POLICY "risk_scores_tenant_isolation" ON "public"."student_risk_scores"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "risk_scores_staff_select" ON "public"."student_risk_scores"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = student_risk_scores.tenant_id
        )
    );

CREATE POLICY "risk_scores_service_all" ON "public"."student_risk_scores"
    FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Risk Alerts: Staff can view/manage, system can create
CREATE POLICY "risk_alerts_tenant_isolation" ON "public"."risk_alerts"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "risk_alerts_staff_select" ON "public"."risk_alerts"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = risk_alerts.tenant_id
        )
    );

CREATE POLICY "risk_alerts_staff_update" ON "public"."risk_alerts"
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = risk_alerts.tenant_id
        )
    );

CREATE POLICY "risk_alerts_service_all" ON "public"."risk_alerts"
    FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Grade Trends: Staff can view, system can write
CREATE POLICY "grade_trends_tenant_isolation" ON "public"."grade_trends"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "grade_trends_staff_select" ON "public"."grade_trends"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = grade_trends.tenant_id
        )
        OR EXISTS (
            SELECT 1 FROM public.parent_student_links psl
            JOIN public.parents p ON p.id = psl.parent_id
            WHERE psl.student_id = grade_trends.student_id
            AND p.profile_id = auth.uid()
        )
    );

CREATE POLICY "grade_trends_service_all" ON "public"."grade_trends"
    FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Attendance Patterns: Staff can view, system can write
CREATE POLICY "attendance_patterns_tenant_isolation" ON "public"."attendance_patterns"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "attendance_patterns_staff_select" ON "public"."attendance_patterns"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'teacher', 'principal')
            AND tenant_id = attendance_patterns.tenant_id
        )
    );

CREATE POLICY "attendance_patterns_service_all" ON "public"."attendance_patterns"
    FOR ALL TO service_role USING (true) WITH CHECK (true);

-- =====================================================
-- 7. Risk Calculation Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.calculate_student_risk_score(
    p_student_id uuid,
    p_term_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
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

-- =====================================================
-- 8. Detect Attendance Patterns Function
-- =====================================================

CREATE OR REPLACE FUNCTION public.detect_attendance_patterns(p_student_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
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

-- =====================================================
-- 9. Grants
-- =====================================================

GRANT ALL ON TABLE "public"."student_risk_scores" TO "authenticated";
GRANT ALL ON TABLE "public"."student_risk_scores" TO "service_role";
GRANT ALL ON TABLE "public"."risk_alerts" TO "authenticated";
GRANT ALL ON TABLE "public"."risk_alerts" TO "service_role";
GRANT ALL ON TABLE "public"."grade_trends" TO "authenticated";
GRANT ALL ON TABLE "public"."grade_trends" TO "service_role";
GRANT ALL ON TABLE "public"."attendance_patterns" TO "authenticated";
GRANT ALL ON TABLE "public"."attendance_patterns" TO "service_role";

GRANT EXECUTE ON FUNCTION public.calculate_student_risk_score(uuid, uuid) TO "authenticated";
GRANT EXECUTE ON FUNCTION public.calculate_student_risk_score(uuid, uuid) TO "service_role";
GRANT EXECUTE ON FUNCTION public.detect_attendance_patterns(uuid) TO "authenticated";
GRANT EXECUTE ON FUNCTION public.detect_attendance_patterns(uuid) TO "service_role";
