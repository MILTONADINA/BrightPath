-- Migration: Create canonical `app_role` enum for new installations
-- This script ensures the `app_role` type exists with all required values.
-- It is designed to be safe to run on databases where the type may already exist.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'app_role') THEN
    -- The app_role type does not exist, so create it with all canonical values.
    CREATE TYPE public.app_role AS ENUM (
      'vendor',
      'platform_admin',
      'owner',
      'admin',
      'principal',
      'exam_officer',
      'finance',
      'hod',
      'teacher',
      'parent',
      'student'
    );
    RAISE NOTICE 'Enum app_role created with all canonical values.';
  ELSE
    -- The app_role type already exists.
    -- The existing incremental migrations will handle adding any missing values.
    -- This block is intentionally left empty to avoid errors on existing databases.
    RAISE NOTICE 'Enum app_role already exists. Skipping creation.';
  END IF;
END;
$$;
