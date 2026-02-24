-- E2E Testing: Seed Test Users with Roles
-- Industry standard: Assign roles to existing users for dashboard access
-- Simple version that just inserts roles for users missing them

-- Ensure Demo Tenant Exists
INSERT INTO public.tenants (id, slug, name, type, status, subscription_status, country_code)
VALUES ('11111111-1111-1111-1111-111111111111', 'demo', 'Demo School', 'standalone', 'active', 'active', 'KE')
ON CONFLICT (id) DO UPDATE SET status = 'active';

-- Assign admin role to any profile user who doesn't have a role yet
-- Using a subquery to check for existing roles first
INSERT INTO public.user_roles (user_id, role, tenant_id)
SELECT p.id, 'admin', COALESCE(p.tenant_id, '11111111-1111-1111-1111-111111111111')
FROM public.profiles p
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_roles ur WHERE ur.user_id = p.id
);
