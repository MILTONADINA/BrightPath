-- Batch 21: Add extensive missing columns (Part 8) - Terms and academic year tables

-- Add more term columns
ALTER TABLE public.terms
ADD COLUMN IF NOT EXISTS term_number INTEGER,
ADD COLUMN IF NOT EXISTS term_type TEXT,
ADD COLUMN IF NOT EXISTS exam_start_date DATE,
ADD COLUMN IF NOT EXISTS exam_end_date DATE,
ADD COLUMN IF NOT EXISTS report_card_date DATE,
ADD COLUMN IF NOT EXISTS registration_deadline DATE,
ADD COLUMN IF NOT EXISTS fee_deadline DATE,
ADD COLUMN IF NOT EXISTS grading_deadline DATE,
ADD COLUMN IF NOT EXISTS result_release_date DATE,
ADD COLUMN IF NOT EXISTS is_registration_open BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS configuration JSONB DEFAULT '{}'::jsonb;

-- Add more academic_years columns
ALTER TABLE public.academic_years
ADD COLUMN IF NOT EXISTS year_code TEXT,
ADD COLUMN IF NOT EXISTS enrollment_target INTEGER,
ADD COLUMN IF NOT EXISTS actual_enrollment INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS budget DECIMAL(15,2),
ADD COLUMN IF NOT EXISTS actual_revenue DECIMAL(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS actual_expenses DECIMAL(15,2) DEFAULT 0,
ADD COLUMN IF NOT EXISTS graduation_date DATE,
ADD COLUMN IF NOT EXISTS configuration JSONB DEFAULT '{}'::jsonb;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_terms_term_number ON public.terms(term_number);
CREATE INDEX IF NOT EXISTS idx_terms_is_registration_open ON public.terms(is_registration_open);
CREATE INDEX IF NOT EXISTS idx_academic_years_year_code ON public.academic_years(year_code);
CREATE INDEX IF NOT EXISTS idx_academic_years_is_current ON public.academic_years(is_current) WHERE is_current = true;