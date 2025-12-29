-- Minimal Seed Data for E2E Tests

-- 1. Create Tenant and Organization
-- tenants has: id, name, type, slug, status, currency, country_code
INSERT INTO public.tenants (id, slug, name, type, status, subscription_status, country_code)
VALUES 
    ('11111111-1111-1111-1111-111111111111', 'demo', 'Demo School', 'standalone', 'active', 'active', 'KE')
ON CONFLICT (id) DO NOTHING;

-- organizations has: id, tenant_id, name, type
-- type allowed: primary, secondary, ... (replacing 'school' with 'primary')
INSERT INTO public.organizations (id, tenant_id, name, type)
VALUES 
    ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Demo School Main', 'primary')
ON CONFLICT (id) DO NOTHING;

-- 2. Create Roles
-- Using table schema: id, tenant_id, name, display_name, description, type, level
INSERT INTO public.roles (id, tenant_id, name, display_name, description, type, level)
VALUES
    ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'super_admin', 'Super Admin', 'System Administrator', 'system', 0),
    ('44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', 'school_owner', 'School Owner', 'Owner of the school', 'school', 10),
    ('55555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', 'admin', 'Administrator', 'School Administrator', 'school', 20),
    ('66666666-6666-6666-6666-666666666666', '11111111-1111-1111-1111-111111111111', 'teacher', 'Teacher', 'Academic Staff', 'school', 40),
    ('77777777-7777-7777-7777-777777777777', '11111111-1111-1111-1111-111111111111', 'parent', 'Parent', 'Parent or Guardian', 'guardian', 80),
    ('88888888-8888-8888-8888-888888888888', '11111111-1111-1111-1111-111111111111', 'student', 'Student', 'Student', 'learner', 100)
ON CONFLICT (tenant_id, name) DO UPDATE SET id=EXCLUDED.id; 
