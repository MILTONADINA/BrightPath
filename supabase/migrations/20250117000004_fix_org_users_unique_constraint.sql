-- Fix org_users unique constraint for signup flow
-- The initialize_tenant_for_signup function uses ON CONFLICT (organization_id, user_id)
-- but the unique constraint was missing, causing signups to fail

BEGIN;

-- Add unique constraint on (organization_id, user_id) if it doesn't exist
DO $$
BEGIN
  -- Check if constraint exists
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'org_users_organization_id_user_id_key'
    AND conrelid = 'public.org_users'::regclass
  ) THEN
    -- Add the unique constraint
    ALTER TABLE public.org_users
    ADD CONSTRAINT org_users_organization_id_user_id_key
    UNIQUE (organization_id, user_id);

    RAISE NOTICE '✓ Added unique constraint to org_users(organization_id, user_id)';
  ELSE
    RAISE NOTICE '✓ Unique constraint already exists on org_users(organization_id, user_id)';
  END IF;
END $$;

-- Verify the constraint exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'org_users_organization_id_user_id_key'
    AND conrelid = 'public.org_users'::regclass
  ) THEN
    RAISE EXCEPTION 'Failed to create unique constraint on org_users';
  END IF;

  RAISE NOTICE '✓ Verified: org_users unique constraint exists';
END $$;

COMMIT;

