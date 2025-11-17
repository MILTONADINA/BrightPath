-- Run this query in Lovable to diagnose the role issue
-- This will bypass RLS and show us the TRUE database state

-- 1. Check if roles actually exist in database (bypass RLS)
SELECT
  'Roles in database (RLS bypassed)' as check_type,
  ur.id,
  ur.user_id,
  ur.tenant_id,
  ur.school_id,
  ur.role,
  ur.department_id,
  ur.created_at
FROM public.user_roles ur
WHERE ur.user_id = '1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid;

-- 2. Check profile data
SELECT
  'Profile data' as check_type,
  id,
  tenant_id,
  school_id,
  email,
  full_name
FROM public.profiles
WHERE id = '1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid;

-- 3. List ALL RLS policies on user_roles table
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'user_roles'
ORDER BY policyname;

-- 4. Check if unique index allows the roles we inserted
SELECT
  indexname,
  indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'user_roles';

-- 5. Test what get_user_tenant returns for this user
SELECT public.get_user_tenant('1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid) as user_tenant_id;

-- 6. Try to SELECT roles AS the user would (simulating auth.uid())
-- This requires setting the JWT, but we can at least check the policy logic
SELECT
  'Policy check' as check_type,
  ur.role,
  (ur.user_id = '1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid) as matches_user_id_check,
  (ur.tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = '1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid)) as matches_tenant_check
FROM public.user_roles ur
WHERE ur.user_id = '1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid;

