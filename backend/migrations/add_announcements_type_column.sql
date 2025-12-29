-- Migration: Add type column to announcements table
-- Created: 2025-12-19

BEGIN;

-- Add type column with default value
ALTER TABLE public.announcements 
ADD COLUMN IF NOT EXISTS type VARCHAR(50) DEFAULT 'info';

-- Add comment to document the column
COMMENT ON COLUMN public.announcements.type IS 'Type of announcement: info, warning, error, success';

-- Update existing records to have 'info' type (already handled by DEFAULT, but explicit for clarity)
UPDATE public.announcements 
SET type = 'info' 
WHERE type IS NULL;

COMMIT;
