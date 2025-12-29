-- Note: grades and assessments tables may already exist, this migration adds enhancements

-- CreateEnum for assessment type
DO $$ BEGIN
 CREATE TYPE "public"."assessment_type_enum" AS ENUM ('homework', 'quiz', 'test', 'exam', 'project', 'participation', 'midterm', 'final');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateEnum for grade status
DO $$ BEGIN
 CREATE TYPE "public"."grade_status" AS ENUM ('draft', 'published', 'verified');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- Enhance grades table if it exists, or create it
CREATE TABLE IF NOT EXISTS "public"."grades" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "class_id" UUID,
    "academic_year_id" UUID,
    "term_id" UUID,
    "assessment_type" "public"."assessment_type_enum" NOT NULL,
    "assessment_name" VARCHAR(255) NOT NULL,
    "score" DECIMAL(6, 2) NOT NULL,
    "max_score" DECIMAL(6, 2) NOT NULL DEFAULT 100,
    "weight" DECIMAL(5, 2) DEFAULT 1.0,
    "grade_letter" VARCHAR(5),
    "remarks" TEXT,
    "status" "public"."grade_status" NOT NULL DEFAULT 'draft',
    "entered_by" UUID,
    "verified_by" UUID,
    "date_assessed" DATE,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "grades_pkey" PRIMARY KEY ("id")
);

-- Create grade_components table for weighted grading systems
CREATE TABLE IF NOT EXISTS "public"."grade_components" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "grade_level_id" UUID,
    "component_name" VARCHAR(255) NOT NULL,
    "component_type" "public"."assessment_type_enum" NOT NULL,
    "weight_percentage" DECIMAL(5, 2) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grade_components_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "grades_tenant_id_idx" ON "public"."grades"("tenant_id");
CREATE INDEX "grades_student_id_idx" ON "public"."grades"("student_id");
CREATE INDEX "grades_subject_id_idx" ON "public"."grades"("subject_id");
CREATE INDEX "grades_class_id_idx" ON "public"."grades"("class_id");
CREATE INDEX "grades_academic_year_term_idx" ON "public"."grades"("academic_year_id", "term_id");
CREATE INDEX "grades_status_idx" ON "public"."grades"("status");

CREATE INDEX "grade_components_tenant_id_idx" ON "public"."grade_components"("tenant_id");
CREATE INDEX "grade_components_subject_id_idx" ON "public"."grade_components"("subject_id");

-- AddForeignKey (if tables don't already have them)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'grades_tenant_id_fkey'
    ) THEN
        ALTER TABLE "public"."grades" ADD CONSTRAINT "grades_tenant_id_fkey" 
        FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END$$;

-- Enable Row Level Security
ALTER TABLE "public"."grades" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."grade_components" ENABLE ROW LEVEL SECURITY;

-- Create RLS Policies
CREATE POLICY "Users can view grades in their tenant" ON "public"."grades"
  FOR SELECT USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Teachers can create grades" ON "public"."grades"
  FOR INSERT WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND role IN ('teacher', 'admin', 'principal')
    )
  );

CREATE POLICY "Teachers can update their grades" ON "public"."grades"
  FOR UPDATE USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND role IN ('teacher', 'admin', 'principal')
    )
  );

-- Grade components policies
CREATE POLICY "Users can view grade components" ON "public"."grade_components"
  FOR SELECT USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage grade components" ON "public"."grade_components"
  FOR ALL USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'principal')
    )
  );
