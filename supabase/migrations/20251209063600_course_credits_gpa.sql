-- =============================================
-- TVET/University Course Credits Enhancement
-- Adds course credit hours, GPA calculation, 
-- and transcript support for higher education
-- =============================================

-- Course credit hours extension
ALTER TABLE "public"."courses" ADD COLUMN IF NOT EXISTS "credit_hours" NUMERIC(4,2) DEFAULT 0;
ALTER TABLE "public"."courses" ADD COLUMN IF NOT EXISTS "course_level" TEXT CHECK ("course_level" IN ('100', '200', '300', '400', '500', '600'));
ALTER TABLE "public"."courses" ADD COLUMN IF NOT EXISTS "is_elective" BOOLEAN DEFAULT false;
ALTER TABLE "public"."courses" ADD COLUMN IF NOT EXISTS "prerequisites" UUID[] DEFAULT '{}';
ALTER TABLE "public"."courses" ADD COLUMN IF NOT EXISTS "corequisites" UUID[] DEFAULT '{}';

-- Credit requirements per program
CREATE TABLE IF NOT EXISTS "public"."program_credit_requirements" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "program_name" TEXT NOT NULL,
  "school_type" TEXT NOT NULL CHECK ("school_type" IN ('tvet', 'university', 'polytechnic')),
  "total_credits_required" NUMERIC(5,2) NOT NULL,
  "core_credits_required" NUMERIC(5,2) NOT NULL,
  "elective_credits_required" NUMERIC(5,2) NOT NULL,
  "min_gpa_required" NUMERIC(3,2) DEFAULT 2.0,
  "max_duration_years" INTEGER DEFAULT 4,
  "created_at" TIMESTAMPTZ DEFAULT now(),
  "updated_at" TIMESTAMPTZ DEFAULT now()
);

-- Student course enrollments with grades and credits
CREATE TABLE IF NOT EXISTS "public"."student_course_enrollments" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "student_id" UUID REFERENCES "public"."students"("id") ON DELETE CASCADE NOT NULL,
  "course_id" UUID REFERENCES "public"."courses"("id") ON DELETE CASCADE NOT NULL,
  "academic_year_id" UUID REFERENCES "public"."academic_years"("id") NOT NULL,
  "term_id" UUID REFERENCES "public"."terms"("id") NOT NULL,
  "enrollment_status" TEXT NOT NULL DEFAULT 'enrolled' CHECK ("enrollment_status" IN ('enrolled', 'dropped', 'completed', 'failed', 'withdrawn', 'incomplete')),
  "grade_points" NUMERIC(3,2),
  "letter_grade" TEXT,
  "credits_earned" NUMERIC(4,2) DEFAULT 0,
  "credits_attempted" NUMERIC(4,2) DEFAULT 0,
  "is_repeated" BOOLEAN DEFAULT false,
  "enrolled_at" TIMESTAMPTZ DEFAULT now(),
  "completed_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ DEFAULT now(),
  "updated_at" TIMESTAMPTZ DEFAULT now(),
  UNIQUE("student_id", "course_id", "term_id")
);

-- GPA records per term and cumulative
CREATE TABLE IF NOT EXISTS "public"."student_gpa_records" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "student_id" UUID REFERENCES "public"."students"("id") ON DELETE CASCADE NOT NULL,
  "term_id" UUID REFERENCES "public"."terms"("id"),
  "academic_year_id" UUID REFERENCES "public"."academic_years"("id"),
  "gpa_type" TEXT NOT NULL CHECK ("gpa_type" IN ('term', 'cumulative', 'major')),
  "gpa" NUMERIC(4,3) NOT NULL,
  "credits_attempted" NUMERIC(6,2) NOT NULL,
  "credits_earned" NUMERIC(6,2) NOT NULL,
  "quality_points" NUMERIC(8,2) NOT NULL,
  "academic_standing" TEXT DEFAULT 'good' CHECK ("academic_standing" IN ('good', 'probation', 'suspension', 'dean_list', 'president_list')),
  "calculated_at" TIMESTAMPTZ DEFAULT now(),
  "created_at" TIMESTAMPTZ DEFAULT now()
);

-- Transcript requests
CREATE TABLE IF NOT EXISTS "public"."transcript_requests" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" UUID REFERENCES "public"."tenants"("id") ON DELETE CASCADE NOT NULL,
  "student_id" UUID REFERENCES "public"."students"("id") ON DELETE CASCADE NOT NULL,
  "requested_by" UUID REFERENCES "public"."profiles"("id") NOT NULL,
  "transcript_type" TEXT NOT NULL CHECK ("transcript_type" IN ('official', 'unofficial', 'sealed')),
  "purpose" TEXT,
  "recipient_name" TEXT,
  "recipient_address" TEXT,
  "delivery_method" TEXT CHECK ("delivery_method" IN ('email', 'mail', 'pickup')),
  "copies_requested" INTEGER DEFAULT 1,
  "status" TEXT DEFAULT 'pending' CHECK ("status" IN ('pending', 'processing', 'ready', 'delivered', 'cancelled')),
  "fee_amount" NUMERIC(10,2) DEFAULT 0,
  "fee_paid" BOOLEAN DEFAULT false,
  "processed_at" TIMESTAMPTZ,
  "delivered_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ DEFAULT now(),
  "updated_at" TIMESTAMPTZ DEFAULT now()
);

-- GPA calculation function
CREATE OR REPLACE FUNCTION "public"."calculate_student_gpa"(
  p_student_id UUID,
  p_term_id UUID DEFAULT NULL,
  p_gpa_type TEXT DEFAULT 'cumulative'
)
RETURNS TABLE(
  gpa NUMERIC,
  credits_attempted NUMERIC,
  credits_earned NUMERIC,
  quality_points NUMERIC,
  academic_standing TEXT
) AS $$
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Letter grade to points conversion
CREATE OR REPLACE FUNCTION "public"."grade_to_points"(letter_grade TEXT)
RETURNS NUMERIC AS $$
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
$$ LANGUAGE plpgsql IMMUTABLE;

-- RLS Policies
ALTER TABLE "public"."program_credit_requirements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."student_course_enrollments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."student_gpa_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."transcript_requests" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_program_credits" ON "public"."program_credit_requirements"
  FOR ALL USING ("tenant_id" = current_tenant_id());

CREATE POLICY "tenant_isolation_course_enrollments" ON "public"."student_course_enrollments"
  FOR ALL USING ("tenant_id" = current_tenant_id());

CREATE POLICY "tenant_isolation_gpa_records" ON "public"."student_gpa_records"
  FOR ALL USING ("tenant_id" = current_tenant_id());

CREATE POLICY "tenant_isolation_transcript_requests" ON "public"."transcript_requests"
  FOR ALL USING ("tenant_id" = current_tenant_id());

-- Indexes
CREATE INDEX IF NOT EXISTS "idx_course_enrollments_student" ON "public"."student_course_enrollments"("student_id");
CREATE INDEX IF NOT EXISTS "idx_course_enrollments_term" ON "public"."student_course_enrollments"("term_id");
CREATE INDEX IF NOT EXISTS "idx_gpa_records_student" ON "public"."student_gpa_records"("student_id");
CREATE INDEX IF NOT EXISTS "idx_transcript_requests_student" ON "public"."transcript_requests"("student_id");
