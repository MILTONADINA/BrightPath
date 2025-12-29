-- Add type column to announcements table
ALTER TABLE public.announcements 
ADD COLUMN IF NOT EXISTS type VARCHAR(50) DEFAULT 'info';

-- Add comment
COMMENT ON COLUMN public.announcements.type IS 'Type of announcement: info, warning, error, success';
