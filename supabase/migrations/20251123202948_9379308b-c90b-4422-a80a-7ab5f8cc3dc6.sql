-- Batch 19: Add extensive missing columns (Part 7) - Program and class tables

-- Add more program columns
ALTER TABLE public.programs
ADD COLUMN IF NOT EXISTS code TEXT,
ADD COLUMN IF NOT EXISTS category TEXT,
ADD COLUMN IF NOT EXISTS type TEXT,
ADD COLUMN IF NOT EXISTS fee_structure_id UUID,
ADD COLUMN IF NOT EXISTS coordinator_id UUID,
ADD COLUMN IF NOT EXISTS enrollment_capacity INTEGER,
ADD COLUMN IF NOT EXISTS current_enrollment INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS application_deadline DATE,
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS completion_criteria JSONB,
ADD COLUMN IF NOT EXISTS certificate_type TEXT,
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

-- Add more class_sections columns (beyond what exists)
ALTER TABLE public.class_sections
ADD COLUMN IF NOT EXISTS tenant_id UUID,
ADD COLUMN IF NOT EXISTS school_id UUID,
ADD COLUMN IF NOT EXISTS section_code TEXT,
ADD COLUMN IF NOT EXISTS floor TEXT,
ADD COLUMN IF NOT EXISTS building TEXT,
ADD COLUMN IF NOT EXISTS equipment JSONB,
ADD COLUMN IF NOT EXISTS timetable_id UUID,
ADD COLUMN IF NOT EXISTS academic_level TEXT,
ADD COLUMN IF NOT EXISTS subjects_offered TEXT[],
ADD COLUMN IF NOT EXISTS average_age DECIMAL(4,1),
ADD COLUMN IF NOT EXISTS gender_ratio JSONB;

-- Add foreign keys for class_sections
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'class_sections_tenant_id_fkey'
  ) THEN
    ALTER TABLE public.class_sections
    ADD CONSTRAINT class_sections_tenant_id_fkey 
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'class_sections_school_id_fkey'
  ) THEN
    ALTER TABLE public.class_sections
    ADD CONSTRAINT class_sections_school_id_fkey 
    FOREIGN KEY (school_id) REFERENCES public.schools(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_programs_code ON public.programs(code);
CREATE INDEX IF NOT EXISTS idx_programs_coordinator ON public.programs(coordinator_id);
CREATE INDEX IF NOT EXISTS idx_programs_featured ON public.programs(is_featured) WHERE is_featured = true;
CREATE INDEX IF NOT EXISTS idx_class_sections_tenant ON public.class_sections(tenant_id);
CREATE INDEX IF NOT EXISTS idx_class_sections_school ON public.class_sections(school_id);
CREATE INDEX IF NOT EXISTS idx_class_sections_section_code ON public.class_sections(section_code);