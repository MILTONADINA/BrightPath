-- Migration: Fix Accessibility Schema Consistency
-- Date: 2025-01-22
-- Purpose: Ensure user_accessibility_preferences table uses reduce_motion (not reduced_motion) to match code and types

-- Check if column exists as reduced_motion and rename it
DO $$
BEGIN
  -- Check if reduced_motion column exists
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'user_accessibility_preferences'
    AND column_name = 'reduced_motion'
  ) THEN
    -- Rename column to reduce_motion
    ALTER TABLE public.user_accessibility_preferences
    RENAME COLUMN reduced_motion TO reduce_motion;
  END IF;

  -- Ensure reduce_motion column exists (create if it doesn't exist)
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'user_accessibility_preferences'
    AND column_name = 'reduce_motion'
  ) THEN
    ALTER TABLE public.user_accessibility_preferences
    ADD COLUMN reduce_motion boolean DEFAULT false;
  END IF;
END $$;

-- Add comment
COMMENT ON COLUMN public.user_accessibility_preferences.reduce_motion IS
  'User preference to reduce motion/animations for accessibility';

