-- ============================================================================
-- FIX: Add missing display_username column to username_identities table
-- Run this in Supabase SQL Editor to fix the login error
-- ============================================================================

-- Add display_username column if it doesn't exist
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'username_identities'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'username_identities' AND column_name = 'display_username'
  ) THEN
    ALTER TABLE public.username_identities ADD COLUMN display_username TEXT;
    -- Populate display_username from display_name
    UPDATE public.username_identities SET display_username = display_name WHERE display_username IS NULL;
    -- Make it NOT NULL after populating
    ALTER TABLE public.username_identities ALTER COLUMN display_username SET NOT NULL;
  END IF;
END $$;

