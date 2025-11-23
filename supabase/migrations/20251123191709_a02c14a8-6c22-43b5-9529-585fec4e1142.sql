-- Complete pending migrations 2 and 3 with fixed diagnostics

-- ================= Migration 2: Diagnose and fix roles =================
BEGIN;

DO $$
DECLARE
  profile_count INTEGER;
  role_count INTEGER;
  user_with_no_roles INTEGER;
  rec RECORD;
BEGIN
  SELECT COUNT(*) INTO profile_count FROM public.profiles;
  RAISE NOTICE '========================================';
  RAISE NOTICE 'DIAGNOSTIC: Database State';
  RAISE NOTICE '========================================';
  RAISE NOTICE 'Total profiles: %', profile_count;

  SELECT COUNT(*) INTO role_count FROM public.user_roles;
  RAISE NOTICE 'Total user_roles: %', role_count;

  SELECT COUNT(DISTINCT p.id) INTO user_with_no_roles
  FROM public.profiles p
  LEFT JOIN public.user_roles ur ON ur.user_id = p.id
  WHERE ur.id IS NULL
    AND p.tenant_id IS NOT NULL;

  RAISE NOTICE 'Profiles without roles: %', user_with_no_roles;

  FOR rec IN (
    SELECT
      p.id as user_id,
      p.email,
      p.full_name,
      p.tenant_id,
      p.school_id,
      array_agg(ur.role) FILTER (WHERE ur.role IS NOT NULL) as roles
    FROM public.profiles p
    LEFT JOIN public.user_roles ur ON ur.user_id = p.id
    GROUP BY p.id, p.email, p.full_name, p.tenant_id, p.school_id
    ORDER BY p.created_at DESC
    LIMIT 10
  ) LOOP
    RAISE NOTICE 'User: % (%) - Roles: %', rec.email, rec.user_id, rec.roles;
  END LOOP;
END $$;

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

DO $$
DECLARE
  fixed_count INTEGER;
  remaining_without_roles INTEGER;
  rec RECORD;
BEGIN
  RAISE NOTICE '========================================';
  RAISE NOTICE 'VERIFICATION: After Role Assignment';
  RAISE NOTICE '========================================';

  SELECT COUNT(DISTINCT user_id) INTO fixed_count FROM public.user_roles;
  RAISE NOTICE 'Users with roles: %', fixed_count;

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

-- ================= Migration 3: Fix security_audit_log INSERT policy =================
BEGIN;

DROP POLICY IF EXISTS "Authenticated users can insert audit logs" ON public.security_audit_log;
CREATE POLICY "Authenticated users can insert audit logs"
  ON public.security_audit_log
  FOR INSERT
  WITH CHECK (
    auth.uid() IS NOT NULL
    AND (user_id = auth.uid() OR user_id IS NULL)
  );

DO $$
DECLARE
  policy_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'security_audit_log';

  RAISE NOTICE '✓ security_audit_log has % policies', policy_count;

  IF policy_count < 4 THEN
    RAISE WARNING 'Expected at least 4 policies on security_audit_log (service_role ALL, admins SELECT, users SELECT own, authenticated INSERT)';
  ELSE
    RAISE NOTICE '✓ All required policies exist on security_audit_log';
  END IF;
END $$;

COMMIT;