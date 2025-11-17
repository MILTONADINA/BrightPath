-- Delete existing roles for the test user and insert fresh ones
-- Simplified version that actually works

-- Delete existing roles for the test user
DELETE FROM public.user_roles
WHERE user_id = '1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid;

-- Insert principal role
INSERT INTO public.user_roles (id, user_id, tenant_id, school_id, role, department_id, created_at)
SELECT
  gen_random_uuid(),
  p.id,
  p.tenant_id,
  p.school_id,
  'principal'::app_role,
  NULL,
  now()
FROM public.profiles p
WHERE p.id = '1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid;

-- Insert admin role
INSERT INTO public.user_roles (id, user_id, tenant_id, school_id, role, department_id, created_at)
SELECT
  gen_random_uuid(),
  p.id,
  p.tenant_id,
  p.school_id,
  'admin'::app_role,
  NULL,
  now()
FROM public.profiles p
WHERE p.id = '1e3723b8-cb54-41e8-9d19-40d5b268fcd1'::uuid;

