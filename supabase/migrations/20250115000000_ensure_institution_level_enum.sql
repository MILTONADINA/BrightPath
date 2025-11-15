-- Ensure institution_level enum type exists
-- This migration is idempotent and safe to run multiple times

DO $$
BEGIN
  -- Check if the enum type exists
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'institution_level'
  ) THEN
    -- Create the enum type with the values used throughout the codebase
    CREATE TYPE public.institution_level AS ENUM (
      'primary',
      'secondary',
      'tvet',
      'university'
    );

    RAISE NOTICE 'Created institution_level enum type';
  ELSE
    RAISE NOTICE 'institution_level enum type already exists';
  END IF;
END $$;

-- Ensure the tenants table has the institution_level column
-- This is idempotent (ADD COLUMN IF NOT EXISTS)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'tenants'
    AND column_name = 'institution_level'
  ) THEN
    ALTER TABLE public.tenants
    ADD COLUMN institution_level public.institution_level DEFAULT 'secondary'::institution_level;

    RAISE NOTICE 'Added institution_level column to tenants table';
  ELSE
    RAISE NOTICE 'institution_level column already exists in tenants table';
  END IF;
END $$;

