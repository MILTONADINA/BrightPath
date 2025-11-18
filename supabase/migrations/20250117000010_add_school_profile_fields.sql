-- Add additional fields to schools table
ALTER TABLE public.schools
ADD COLUMN IF NOT EXISTS code TEXT,
ADD COLUMN IF NOT EXISTS website TEXT,
ADD COLUMN IF NOT EXISTS motto TEXT;

-- Add indexes for code (if used for lookups)
CREATE INDEX IF NOT EXISTS idx_schools_code ON public.schools(code) WHERE code IS NOT NULL;

-- Add comments
COMMENT ON COLUMN public.schools.code IS 'Unique school code/identifier';
COMMENT ON COLUMN public.schools.website IS 'School website URL';
COMMENT ON COLUMN public.schools.motto IS 'School motto or tagline';

