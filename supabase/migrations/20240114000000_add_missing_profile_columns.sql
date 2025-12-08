-- ============================================================================
-- Add missing columns to profiles table
-- ============================================================================

-- Add onboarding_complete column
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN onboarding_complete BOOLEAN DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add address column
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN address TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Add must_change_password column
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN must_change_password BOOLEAN DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;
