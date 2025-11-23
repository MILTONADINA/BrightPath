-- Batch 14: Add extensive missing columns (Part 3) - Academic tables

-- Add more course columns
ALTER TABLE public.courses
ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
ADD COLUMN IF NOT EXISTS video_url TEXT,
ADD COLUMN IF NOT EXISTS materials_url TEXT[],
ADD COLUMN IF NOT EXISTS difficulty_level TEXT,
ADD COLUMN IF NOT EXISTS language TEXT DEFAULT 'en',
ADD COLUMN IF NOT EXISTS tags TEXT[],
ADD COLUMN IF NOT EXISTS rating DECIMAL(3,2),
ADD COLUMN IF NOT EXISTS enrollment_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS completion_rate DECIMAL(5,2);

-- Add more assessment columns
ALTER TABLE public.assessments
ADD COLUMN IF NOT EXISTS pass_percentage DECIMAL(5,2) DEFAULT 50,
ADD COLUMN IF NOT EXISTS time_limit_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS shuffle_options BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS allow_review BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS show_results_immediately BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS certificate_template_id UUID,
ADD COLUMN IF NOT EXISTS passing_certificate TEXT,
ADD COLUMN IF NOT EXISTS attempts_allowed INTEGER DEFAULT 1;

-- Add more grade columns
ALTER TABLE public.grades
ADD COLUMN IF NOT EXISTS time_taken_minutes INTEGER,
ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS auto_graded BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS manual_override BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS override_reason TEXT,
ADD COLUMN IF NOT EXISTS flagged BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS flag_reason TEXT;

-- Add more enrollment columns
ALTER TABLE public.enrollments
ADD COLUMN IF NOT EXISTS enrollment_source TEXT,
ADD COLUMN IF NOT EXISTS referral_code TEXT,
ADD COLUMN IF NOT EXISTS enrollment_fee DECIMAL(10,2),
ADD COLUMN IF NOT EXISTS enrollment_fee_paid BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS enrollment_fee_paid_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS withdrawal_date DATE,
ADD COLUMN IF NOT EXISTS withdrawal_reason TEXT,
ADD COLUMN IF NOT EXISTS certificate_issued BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS certificate_issued_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS certificate_number TEXT;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_courses_difficulty ON public.courses(difficulty_level);
CREATE INDEX IF NOT EXISTS idx_courses_language ON public.courses(language);
CREATE INDEX IF NOT EXISTS idx_courses_rating ON public.courses(rating);
CREATE INDEX IF NOT EXISTS idx_assessments_certificate_template ON public.assessments(certificate_template_id);
CREATE INDEX IF NOT EXISTS idx_grades_flagged ON public.grades(flagged) WHERE flagged = true;
CREATE INDEX IF NOT EXISTS idx_enrollments_withdrawal_date ON public.enrollments(withdrawal_date);