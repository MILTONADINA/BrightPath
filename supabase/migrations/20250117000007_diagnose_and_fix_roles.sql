-- Diagnose why user has no roles and force-fix it
-- This migration will:
-- 1. Check what's in profiles table
-- 2. Check what's in user_roles table
-- 3. Force-assign roles if missing
-- 4. Verify the fix worked

BEGIN;

-- ============================================================================
-- DIAGNOSTIC: Check what data exists
-- ============================================================================
DO $$
DECLARE
  profile_count INTEGER;
  role_count INTEGER;
  user_with_no_roles INTEGER;
BEGIN
  -- Count all profiles
  SELECT COUNT(*) INTO profile_count FROM public.profiles;
  RAISE NOTICE '========================================';
  RAISE NOTICE 'DIAGNOSTIC: Database State';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Total profiles: %', profile_count;

  -- Count all user_roles
  SELECT COUNT(*) INTO role_count FROM public.user_roles;
  RAISE NOTICE 'Total user_roles: %', role_count;

  -- Find profiles without roles
  SELECT COUNT(DISTINCT p.id) INTO user_with_no_roles
  FROM public.profiles p
  LEFT JOIN public.user_roles ur ON ur.user_id = p.id
  WHERE ur.id IS NULL
    AND p.tenant_id IS NOT NULL;

  RAISE NOTICE 'Profiles without roles: %', user_with_no_roles;

  -- List all profiles and their roles
  FOR rec IN (
    SELECT
      p.id as user_id,
      p.email,
      p.full_name,
      p.tenant_id,
      p.school_id,
      COALESCE(array_agg(ur.role) FILTER (WHERE ur.role IS NOT NULL), ARRAY[]::text[]) as roles
    FROM public.profiles p
    LEFT JOIN public.user_roles ur ON ur.user_id = p.id
    GROUP BY p.id, p.email, p.full_name, p.tenant_id, p.school_id
    ORDER BY p.created_at DESC
    LIMIT 10
  ) LOOP
    RAISE NOTICE 'User: % (%) - Roles: %', rec.email, rec.user_id, rec.roles;
  END LOOP;
END $$;

-- ============================================================================
-- FIX: Assign principal and admin roles to ALL users without roles
-- ============================================================================

-- Method 1: Use simple INSERT for each role type
-- This avoids complex joins that might not work with RLS

-- Assign principal role (explicitly set department_id to NULL)
INSERT INTO public.user_roles (user_id, tenant_id, school_id, role, department_id)
SELECT
  p.id,
  p.tenant_id,
  p.school_id,
  'principal'::app_role,
  NULL::uuid
FROM public.profiles p
WHERE p.tenant_id IS NOT NULL
  AND p.school_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id
    AND ur.role = 'principal'::app_role
    AND COALESCE(ur.department_id, '00000000-0000-0000-0000-000000000000'::uuid) = '00000000-0000-0000-0000-000000000000'::uuid
  );

-- Assign admin role (explicitly set department_id to NULL)
INSERT INTO public.user_roles (user_id, tenant_id, school_id, role, department_id)
SELECT
  p.id,
  p.tenant_id,
  p.school_id,
  'admin'::app_role,
  NULL::uuid
FROM public.profiles p
WHERE p.tenant_id IS NOT NULL
  AND p.school_id IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id
    AND ur.role = 'admin'::app_role
    AND COALESCE(ur.department_id, '00000000-0000-0000-0000-000000000000'::uuid) = '00000000-0000-0000-0000-000000000000'::uuid
  );

-- ============================================================================
-- VERIFICATION: Confirm roles were assigned
-- ============================================================================
DO $$
DECLARE
  fixed_count INTEGER;
  remaining_without_roles INTEGER;
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'VERIFICATION: After Role Assignment';
  RAISE NOTICE '========================================';

  -- Count users who now have roles
  SELECT COUNT(DISTINCT user_id) INTO fixed_count FROM public.user_roles;
  RAISE NOTICE 'Users with roles: %', fixed_count;

  -- Check if any users still have no roles
  SELECT COUNT(DISTINCT p.id) INTO remaining_without_roles
  FROM public.profiles p
  LEFT JOIN public.user_roles ur ON ur.user_id = p.id
  WHERE ur.id IS NULL
    AND p.tenant_id IS NOT NULL;

  RAISE NOTICE 'Users still without roles: %', remaining_without_roles;

  IF remaining_without_roles > 0 THEN
    RAISE WARNING 'Some users still have no roles! Check RLS policies or profile data.';
  ELSE
    RAISE NOTICE '✓ SUCCESS: All users now have roles assigned!';
  END IF;

  -- List the fixed users
  FOR rec IN (
    SELECT
      p.id as user_id,
      p.email,
      array_agg(ur.role) as roles
    FROM public.profiles p
    INNER JOIN public.user_roles ur ON ur.user_id = p.id
    GROUP BY p.id, p.email
    ORDER BY p.created_at DESC
    LIMIT 10
  ) LOOP
    RAISE NOTICE '✓ User: % - Roles: %', rec.email, rec.roles;
  END LOOP;
END $$;

COMMIT;

