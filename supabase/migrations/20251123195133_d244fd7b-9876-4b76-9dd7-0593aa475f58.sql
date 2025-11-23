-- Simplified and fixed version of 20250117000007_diagnose_and_fix_roles.sql
BEGIN;

-- Diagnostic: show overall profile and role counts BEFORE fix
DO $$
DECLARE
  profile_count INTEGER;
  role_count INTEGER;
  user_with_no_roles INTEGER;
BEGIN
  SELECT COUNT(*) INTO profile_count FROM public.profiles;
  SELECT COUNT(*) INTO role_count FROM public.user_roles;

  SELECT COUNT(DISTINCT p.id) INTO user_with_no_roles
  FROM public.profiles p
  LEFT JOIN public.user_roles ur ON ur.user_id = p.id
  WHERE ur.id IS NULL
    AND p.tenant_id IS NOT NULL;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'DIAGNOSTIC: Database State BEFORE role fix';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Total profiles: %', profile_count;
  RAISE NOTICE 'Total user_roles: %', role_count;
  RAISE NOTICE 'Profiles without roles: %', user_with_no_roles;
END $$;

-- Fix: assign principal role where missing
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

-- Fix: assign admin role where missing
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

-- Verification: show counts AFTER fix
DO $$
DECLARE
  fixed_count INTEGER;
  remaining_without_roles INTEGER;
BEGIN
  SELECT COUNT(DISTINCT user_id) INTO fixed_count FROM public.user_roles;

  SELECT COUNT(DISTINCT p.id) INTO remaining_without_roles
  FROM public.profiles p
  LEFT JOIN public.user_roles ur ON ur.user_id = p.id
  WHERE ur.id IS NULL
    AND p.tenant_id IS NOT NULL;

  RAISE NOTICE '========================================';
  RAISE NOTICE 'VERIFICATION: After Role Assignment';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Users with roles: %', fixed_count;
  RAISE NOTICE 'Users still without roles: %', remaining_without_roles;

  IF remaining_without_roles > 0 THEN
    RAISE WARNING 'Some users still have no roles! Check RLS policies or profile data.';
  ELSE
    RAISE NOTICE '✓ SUCCESS: All users now have roles assigned!';
  END IF;
END $$;

COMMIT;