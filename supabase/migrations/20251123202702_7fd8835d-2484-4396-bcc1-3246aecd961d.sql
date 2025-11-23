-- Batch 12: Add extensive missing columns to existing tables (Part 1)

-- Add more profile columns
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS two_factor_enabled BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS two_factor_secret TEXT,
ADD COLUMN IF NOT EXISTS backup_codes TEXT[],
ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS account_locked_until TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS data_processing_consent BOOLEAN DEFAULT false;

-- Add more student columns
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS photo_url TEXT,
ADD COLUMN IF NOT EXISTS birth_certificate_number TEXT,
ADD COLUMN IF NOT EXISTS passport_number TEXT,
ADD COLUMN IF NOT EXISTS visa_number TEXT,
ADD COLUMN IF NOT EXISTS visa_expiry DATE,
ADD COLUMN IF NOT EXISTS language_spoken TEXT[],
ADD COLUMN IF NOT EXISTS disability_type TEXT,
ADD COLUMN IF NOT EXISTS learning_support_required BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS iq_score INTEGER,
ADD COLUMN IF NOT EXISTS left_date DATE,
ADD COLUMN IF NOT EXISTS left_reason TEXT;

-- Add more staff columns  
ALTER TABLE public.staff
ADD COLUMN IF NOT EXISTS photo_url TEXT,
ADD COLUMN IF NOT EXISTS passport_number TEXT,
ADD COLUMN IF NOT EXISTS visa_number TEXT,
ADD COLUMN IF NOT EXISTS visa_expiry DATE,
ADD COLUMN IF NOT EXISTS work_permit_number TEXT,
ADD COLUMN IF NOT EXISTS work_permit_expiry DATE,
ADD COLUMN IF NOT EXISTS languages_spoken TEXT[],
ADD COLUMN IF NOT EXISTS specializations TEXT[],
ADD COLUMN IF NOT EXISTS certifications TEXT[],
ADD COLUMN IF NOT EXISTS awards TEXT[],
ADD COLUMN IF NOT EXISTS publications TEXT[];

-- Create indexes for new columns
CREATE INDEX IF NOT EXISTS idx_students_photo_url ON public.students(photo_url) WHERE photo_url IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_students_left_date ON public.students(left_date) WHERE left_date IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_staff_photo_url ON public.staff(photo_url) WHERE photo_url IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_staff_work_permit_expiry ON public.staff(work_permit_expiry) WHERE work_permit_expiry IS NOT NULL;