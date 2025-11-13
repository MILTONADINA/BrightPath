-- MIGRATION: Consolidate and verify all `app_role` enum values
-- This migration is idempotent and can be safely run on any environment.

DO $$
DECLARE
  -- Define the complete list of roles that must exist
  required_roles TEXT[] := ARRAY[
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
  ];
  role_name TEXT;
  enum_exists BOOLEAN;
BEGIN
  -- Loop through each required role
  FOREACH role_name IN ARRAY required_roles
  LOOP
    -- Check if the role already exists in the enum
    SELECT EXISTS (
      SELECT 1
      FROM pg_enum
      WHERE enumtypid = 'app_role'::regtype
      AND enumlabel = role_name
    ) INTO enum_exists;

    -- If the role does not exist, add it
    IF NOT enum_exists THEN
      -- Use EXECUTE to dynamically build the ALTER TYPE statement
      EXECUTE 'ALTER TYPE app_role ADD VALUE IF NOT EXISTS ''' || role_name || '''';
      RAISE NOTICE 'Role "%" added to app_role enum.', role_name;
    ELSE
      RAISE NOTICE 'Role "%" already exists in app_role enum. Skipping.', role_name;
    END IF;
  END LOOP;
END;
$$;
