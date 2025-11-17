-- Fix role assignment for users who signed up without getting roles
-- This handles the bug where initialize_tenant_for_signup didn't assign roles

BEGIN;

-- Step 1: Add unique constraint on (user_id, tenant_id, school_id, role) if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'user_roles_user_tenant_school_role_key'
    AND conrelid = 'public.user_roles'::regclass
  ) THEN
    ALTER TABLE public.user_roles
    ADD CONSTRAINT user_roles_user_tenant_school_role_key
    UNIQUE (user_id, tenant_id, school_id, role);
    RAISE NOTICE '✓ Added unique constraint to user_roles(user_id, tenant_id, school_id, role)';
  ELSE
    RAISE NOTICE '✓ Unique constraint already exists on user_roles';
  END IF;
END $$;

-- Step 2: For all users who have a profile but no roles, assign principal and admin roles
INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
SELECT
  p.id as user_id,
  p.tenant_id,
  p.school_id,
  'principal'::app_role as role
FROM public.profiles p
LEFT JOIN public.user_roles ur ON ur.user_id = p.id AND ur.role = 'principal'::app_role
WHERE ur.id IS NULL  -- No principal role exists
  AND p.tenant_id IS NOT NULL
  AND p.school_id IS NOT NULL
ON CONFLICT (user_id, tenant_id, school_id, role) DO NOTHING;

INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
SELECT
  p.id as user_id,
  p.tenant_id,
  p.school_id,
  'admin'::app_role as role
FROM public.profiles p
LEFT JOIN public.user_roles ur ON ur.user_id = p.id AND ur.role = 'admin'::app_role
WHERE ur.id IS NULL  -- No admin role exists
  AND p.tenant_id IS NOT NULL
  AND p.school_id IS NOT NULL
ON CONFLICT (user_id, tenant_id, school_id, role) DO NOTHING;

-- Step 3: Verify roles were assigned
DO $$
DECLARE
  role_count INTEGER;
  user_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO user_count FROM public.profiles WHERE tenant_id IS NOT NULL;
  SELECT COUNT(DISTINCT user_id) INTO role_count FROM public.user_roles;

  RAISE NOTICE '✓ Fixed role assignment for % users', role_count;
  RAISE NOTICE '✓ Total profiles with tenants: %', user_count;

  IF role_count < user_count THEN
    RAISE WARNING 'Some users still have no roles. Check RLS policies.';
  ELSE
    RAISE NOTICE '✓ All users now have roles assigned';
  END IF;
END $$;

COMMIT;

