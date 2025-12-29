-- Add enhanced fields to grades table for our implementation

-- Add score and max_score as computed columns or aliases
DO $$ 
BEGIN
    -- Add assessment_name if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'grades' 
        AND column_name = 'assessment_name'
    ) THEN
        ALTER TABLE "public"."grades" 
        ADD COLUMN "assessment_name" VARCHAR(255);
    END IF;

    -- Add assessment_type enum if not exists  
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'grades' 
        AND column_name = 'assessment_type'
    ) THEN
        ALTER TABLE "public"."grades" 
        ADD COLUMN "assessment_type" VARCHAR(50);
    END IF;

    -- Add weight for weighted grading
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'grades' 
        AND column_name = 'weight'
    ) THEN
        ALTER TABLE "public"."grades" 
        ADD COLUMN "weight" DECIMAL(5, 2) DEFAULT 1.0;
    END IF;

    -- Add status for draft/published workflow
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'grades' 
        AND column_name = 'status'
    ) THEN
        ALTER TABLE "public"."grades" 
        ADD COLUMN "status" VARCHAR(20) DEFAULT 'draft';
    END IF;

    -- Add date_assessed
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'grades' 
        AND column_name = 'date_assessed'
    ) THEN
        ALTER TABLE "public"."grades" 
        ADD COLUMN "date_assessed" DATE;
    END IF;
END $$;

-- Create grade_components table for weighted grading
CREATE TABLE IF NOT EXISTS "public"."grade_components" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "grade_level_id" UUID,
    "component_name" VARCHAR(255) NOT NULL,
    "component_type" VARCHAR(50) NOT NULL,
    "weight_percentage" DECIMAL(5, 2) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_components_pkey" PRIMARY KEY ("id")
);

-- Add indexes
CREATE INDEX IF NOT EXISTS "grade_components_tenant_id_idx" ON "public"."grade_components"("tenant_id");
CREATE INDEX IF NOT EXISTS "grade_components_subject_id_idx" ON "public"."grade_components"("subject_id");

-- Add foreign keys
ALTER TABLE "public"."grade_components" 
  ADD CONSTRAINT IF NOT EXISTS "grade_components_tenant_id_fkey" 
  FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "public"."grade_components" 
  ADD CONSTRAINT IF NOT EXISTS "grade_components_subject_id_fkey" 
  FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMENT ON TABLE "public"."grade_components" IS 'Weighted grading system configuration per subject';
COMMENT ON COLUMN "public"."grades"."assessment_name" IS 'Name of the assessment (e.g., Midterm Exam, Quiz 1)';
COMMENT ON COLUMN "public"."grades"."weight" IS 'Weight of this grade in final calculation';
COMMENT ON COLUMN "public"."grades"."status" IS 'Status: draft, published, verified';
