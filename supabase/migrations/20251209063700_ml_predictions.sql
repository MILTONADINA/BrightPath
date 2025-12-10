-- =============================================
-- ML-Based Enhanced Predictions
-- Advanced risk prediction with historical patterns,
-- seasonal factors, and intervention tracking
-- =============================================

-- Historical risk predictions for ML training
CREATE TABLE IF NOT EXISTS "public"."risk_prediction_history" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "student_id" UUID REFERENCES "public"."students"("id") ON DELETE CASCADE NOT NULL,
  "prediction_date" DATE NOT NULL,
  "predicted_risk_score" NUMERIC(5,2) NOT NULL,
  "actual_outcome" TEXT CHECK ("actual_outcome" IN ('improved', 'declined', 'stable', 'dropped_out', 'intervention_success')),
  "model_version" TEXT DEFAULT 'v1.0',
  "features_used" JSONB NOT NULL DEFAULT '{}',
  "confidence_score" NUMERIC(4,3),
  "created_at" TIMESTAMPTZ DEFAULT now()
);

-- Intervention tracking
CREATE TABLE IF NOT EXISTS "public"."student_interventions" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "student_id" UUID REFERENCES "public"."students"("id") ON DELETE CASCADE NOT NULL,
  "risk_alert_id" UUID REFERENCES "public"."risk_alerts"("id"),
  "intervention_type" TEXT NOT NULL CHECK ("intervention_type" IN (
    'counseling', 'tutoring', 'parent_meeting', 'attendance_plan',
    'academic_support', 'behavioral_contract', 'peer_mentoring', 'other'
  )),
  "description" TEXT,
  "assigned_to" UUID REFERENCES "public"."profiles"("id"),
  "started_at" TIMESTAMPTZ DEFAULT now(),
  "completed_at" TIMESTAMPTZ,
  "outcome" TEXT CHECK ("outcome" IN ('success', 'partial', 'failed', 'ongoing', 'cancelled')),
  "outcome_notes" TEXT,
  "follow_up_date" DATE,
  "created_at" TIMESTAMPTZ DEFAULT now(),
  "updated_at" TIMESTAMPTZ DEFAULT now()
);

-- Early warning indicators
CREATE TABLE IF NOT EXISTS "public"."early_warning_indicators" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "student_id" UUID REFERENCES "public"."students"("id") ON DELETE CASCADE NOT NULL,
  "indicator_type" TEXT NOT NULL CHECK ("indicator_type" IN (
    'attendance_decline', 'grade_drop', 'assignment_missing', 
    'behavioral_incident', 'engagement_low', 'social_isolation',
    'family_change', 'health_issue'
  )),
  "severity" TEXT NOT NULL CHECK ("severity" IN ('low', 'medium', 'high', 'critical')),
  "detected_at" TIMESTAMPTZ DEFAULT now(),
  "details" JSONB DEFAULT '{}',
  "is_active" BOOLEAN DEFAULT true,
  "resolved_at" TIMESTAMPTZ,
  "resolution_notes" TEXT
);

-- Seasonal risk factors
CREATE TABLE IF NOT EXISTS "public"."seasonal_risk_factors" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "factor_name" TEXT NOT NULL,
  "month_start" INTEGER NOT NULL CHECK ("month_start" BETWEEN 1 AND 12),
  "month_end" INTEGER NOT NULL CHECK ("month_end" BETWEEN 1 AND 12),
  "risk_multiplier" NUMERIC(3,2) DEFAULT 1.0,
  "affected_indicators" TEXT[],
  "description" TEXT,
  "is_active" BOOLEAN DEFAULT true
);

-- ML Feature calculation function
CREATE OR REPLACE FUNCTION "public"."calculate_ml_risk_features"(p_student_id UUID)
RETURNS JSONB AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ML-based risk prediction function
CREATE OR REPLACE FUNCTION "public"."predict_student_risk_ml"(p_student_id UUID)
RETURNS TABLE(
  risk_score NUMERIC,
  confidence NUMERIC,
  risk_factors TEXT[],
  recommended_interventions TEXT[]
) AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS Policies
ALTER TABLE "public"."risk_prediction_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."student_interventions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."early_warning_indicators" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."seasonal_risk_factors" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_risk_history" ON "public"."risk_prediction_history"
  FOR ALL USING ("tenant_id" = current_tenant_id());

CREATE POLICY "tenant_isolation_interventions" ON "public"."student_interventions"
  FOR ALL USING ("tenant_id" = current_tenant_id());

CREATE POLICY "tenant_isolation_warnings" ON "public"."early_warning_indicators"
  FOR ALL USING ("tenant_id" = current_tenant_id());

CREATE POLICY "tenant_isolation_seasonal_factors" ON "public"."seasonal_risk_factors"
  FOR ALL USING ("tenant_id" = current_tenant_id());

-- Indexes
CREATE INDEX IF NOT EXISTS "idx_risk_history_student" ON "public"."risk_prediction_history"("student_id", "prediction_date");
CREATE INDEX IF NOT EXISTS "idx_interventions_student" ON "public"."student_interventions"("student_id");
CREATE INDEX IF NOT EXISTS "idx_warnings_student" ON "public"."early_warning_indicators"("student_id", "is_active");
