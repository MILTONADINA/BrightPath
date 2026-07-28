-- LOCAL DEVELOPMENT SEED — NOT A MIGRATION. Nothing applies this automatically.
--
-- It lived in supabase/migrations/ until 2026-07-27 with no environment guard,
-- so `supabase db push` put 56 shared-password accounts into PRODUCTION —
-- including an unscoped platform_admin. It is out of the migrations directory
-- permanently; anything under supabase/migrations must be assumed to run in prod.
--
-- Run against a LOCAL database only, supplying the password at invocation:
--   psql "$LOCAL_DB_URL" -v test_seed_password="$(openssl rand -base64 24)" \
--     -f scripts/dev-seed/test-users.local.sql
--
-- Comprehensive Test Users for All Roles
-- Created: 2026-02-08
-- Purpose: Enable testing of all 54 role dashboards
--
-- These users will be created via Supabase auth and assigned roles.
-- Use the signup flow or Supabase dashboard to create auth users first.
--
-- Password: set TEST_SEED_PASSWORD and substitute before running. NEVER commit one.
-- Email pattern: test.[role]@brightpath.app

BEGIN;

-- Ensure Demo Tenant exists
INSERT INTO public.tenants (id, slug, name, type, status, subscription_status, country_code)
VALUES ('11111111-1111-1111-1111-111111111111', 'demo', 'Demo School', 'standalone', 'active', 'active', 'KE')
ON CONFLICT (id) DO UPDATE SET status = 'active';

-- Create Demo Organization (if not exists) to satisfy user_roles.school_id FK
INSERT INTO public.organizations (id, tenant_id, name, type, code)
VALUES ('99999999-9999-9999-9999-999999999999', '11111111-1111-1111-1111-111111111111', 'Demo Secondary School', 'k12', 'DEMO001')
ON CONFLICT (id) DO NOTHING;

-- Create Demo School (if not exists)
INSERT INTO public.schools (id, tenant_id, name, code, is_active, country, type, level)
VALUES ('99999999-9999-9999-9999-999999999999', '11111111-1111-1111-1111-111111111111', 'Demo Secondary School', 'DEMO001', true, 'KE', 'k12', 'secondary')
ON CONFLICT (id) DO UPDATE SET is_active = true;

-- Insert auth users for the test profiles
INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, recovery_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at, phone, phone_confirmed_at, phone_change, phone_change_sent_at, email_change, email_change_sent_at, banned_until, reauthentication_token, reauthentication_sent_at, is_sso_user, deleted_at, is_anonymous) VALUES
('00000000-0000-0000-0000-000000000000', '10000001-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.platform_admin@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000002-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.school_owner@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000003-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.principal@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000004-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.deputy_principal@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000005-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.deputy_academics@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000006-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.director_of_studies@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000007-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.senior_master@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000008-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.hod@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000009-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.games_master@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000010-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.discipline_master@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000011-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.admin@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000012-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.bursar@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000013-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.exam_officer@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000014-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.class_teacher@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000015-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.teacher@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000016-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.vice_chancellor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000017-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.deputy_vice_chancellor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000018-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.registrar@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000019-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.university_bursar@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000020-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.dean@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000021-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.associate_dean@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000022-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.department_chair@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000023-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.program_coordinator@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000024-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.professor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000025-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.associate_professor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000026-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.senior_lecturer@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000027-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.lecturer@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000028-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.assistant_lecturer@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000029-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tutorial_assistant@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000030-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.academic_advisor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000031-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.research_assistant@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000032-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tvet_principal@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000033-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tvet_deputy@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000034-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tvet_registrar@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000035-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.hod_tvet@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000036-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.industrial_liaison@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000037-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.attachment_coordinator@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000038-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.chief_instructor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000039-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.instructor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000040-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.workshop_supervisor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000041-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.technician@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000042-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.librarian@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000043-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.lab_technician@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000044-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.nurse@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000045-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.counselor@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000046-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.matron@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000047-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.patron@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000048-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.warden@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000049-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.security@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000050-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.driver@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000051-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.store_keeper@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000052-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.cook@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000053-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.cleaner@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000054-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.parent@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false),
('00000000-0000-0000-0000-000000000000', '10000055-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.student@brightpath.app', extensions.crypt(:'test_seed_password', extensions.gen_salt('bf')), now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false)
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- Test User Profiles (ordered by role category)
-- UUID pattern: role-name mapped to predictable UUIDs
-- =====================================================

-- Helper function to generate test user ID from role name
-- Using predictable UUIDs for test users

-- PLATFORM
INSERT INTO public.profiles (id, tenant_id, full_name, email, status)
VALUES ('10000001-0000-0000-0000-000000000001', NULL, 'Test Platform Admin', 'test.platform_admin@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- GOVERNANCE
INSERT INTO public.profiles (id, tenant_id, full_name, email, status)
VALUES ('10000002-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test School Owner', 'test.school_owner@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- SECONDARY LEADERSHIP
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000003-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Principal', 'test.principal@brightpath.app', 'active'),
('10000004-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Deputy Principal', 'test.deputy_principal@brightpath.app', 'active'),
('10000005-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Deputy Academics', 'test.deputy_academics@brightpath.app', 'active'),
('10000006-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Director of Studies', 'test.director_of_studies@brightpath.app', 'active'),
('10000007-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Senior Master', 'test.senior_master@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- SECONDARY DEPARTMENT HEADS
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000008-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test HOD', 'test.hod@brightpath.app', 'active'),
('10000009-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Games Master', 'test.games_master@brightpath.app', 'active'),
('10000010-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Discipline Master', 'test.discipline_master@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- SECONDARY ADMIN
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000011-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Admin', 'test.admin@brightpath.app', 'active'),
('10000012-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Bursar', 'test.bursar@brightpath.app', 'active'),
('10000013-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Exam Officer', 'test.exam_officer@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- SECONDARY TEACHING
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000014-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Class Teacher', 'test.class_teacher@brightpath.app', 'active'),
('10000015-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Teacher', 'test.teacher@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- UNIVERSITY LEADERSHIP
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000016-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Vice Chancellor', 'test.vice_chancellor@brightpath.app', 'active'),
('10000017-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test DVC', 'test.deputy_vice_chancellor@brightpath.app', 'active'),
('10000018-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Registrar', 'test.registrar@brightpath.app', 'active'),
('10000019-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test University Bursar', 'test.university_bursar@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- UNIVERSITY FACULTY
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000020-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Dean', 'test.dean@brightpath.app', 'active'),
('10000021-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Associate Dean', 'test.associate_dean@brightpath.app', 'active'),
('10000022-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Department Chair', 'test.department_chair@brightpath.app', 'active'),
('10000023-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Program Coordinator', 'test.program_coordinator@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- UNIVERSITY ACADEMIC
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000024-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Professor', 'test.professor@brightpath.app', 'active'),
('10000025-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Associate Professor', 'test.associate_professor@brightpath.app', 'active'),
('10000026-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Senior Lecturer', 'test.senior_lecturer@brightpath.app', 'active'),
('10000027-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Lecturer', 'test.lecturer@brightpath.app', 'active'),
('10000028-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Assistant Lecturer', 'test.assistant_lecturer@brightpath.app', 'active'),
('10000029-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Tutorial Assistant', 'test.tutorial_assistant@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- UNIVERSITY SUPPORT
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000030-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Academic Advisor', 'test.academic_advisor@brightpath.app', 'active'),
('10000031-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Research Assistant', 'test.research_assistant@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- TVET LEADERSHIP
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000032-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test TVET Principal', 'test.tvet_principal@brightpath.app', 'active'),
('10000033-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test TVET Deputy', 'test.tvet_deputy@brightpath.app', 'active'),
('10000034-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test TVET Registrar', 'test.tvet_registrar@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- TVET DEPARTMENT
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000035-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test HOD TVET', 'test.hod_tvet@brightpath.app', 'active'),
('10000036-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Industrial Liaison', 'test.industrial_liaison@brightpath.app', 'active'),
('10000037-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Attachment Coordinator', 'test.attachment_coordinator@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- TVET INSTRUCTIONAL
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000038-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Chief Instructor', 'test.chief_instructor@brightpath.app', 'active'),
('10000039-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Instructor', 'test.instructor@brightpath.app', 'active'),
('10000040-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Workshop Supervisor', 'test.workshop_supervisor@brightpath.app', 'active'),
('10000041-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Technician', 'test.technician@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- SUPPORT - ACADEMIC
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000042-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Librarian', 'test.librarian@brightpath.app', 'active'),
('10000043-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Lab Technician', 'test.lab_technician@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- SUPPORT - WELFARE
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000044-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Nurse', 'test.nurse@brightpath.app', 'active'),
('10000045-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Counselor', 'test.counselor@brightpath.app', 'active'),
('10000046-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Matron', 'test.matron@brightpath.app', 'active'),
('10000047-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Patron', 'test.patron@brightpath.app', 'active'),
('10000048-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Warden', 'test.warden@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- SUPPORT - OPERATIONS
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000049-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Security', 'test.security@brightpath.app', 'active'),
('10000050-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Driver', 'test.driver@brightpath.app', 'active'),
('10000051-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Store Keeper', 'test.store_keeper@brightpath.app', 'active'),
('10000052-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Cook', 'test.cook@brightpath.app', 'active'),
('10000053-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Cleaner', 'test.cleaner@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- USERS
INSERT INTO public.profiles (id, tenant_id, full_name, email, status) VALUES
('10000054-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Parent', 'test.parent@brightpath.app', 'active'),
('10000055-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Test Student', 'test.student@brightpath.app', 'active')
ON CONFLICT (id) DO NOTHING;

-- =====================================================
-- Assign Roles to Test Users
-- =====================================================

INSERT INTO public.user_roles (user_id, role, tenant_id, school_id) VALUES
-- Platform
('10000001-0000-0000-0000-000000000001', 'platform_admin', NULL, NULL),
-- Governance
('10000002-0000-0000-0000-000000000001', 'school_owner', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- Secondary Leadership
('10000003-0000-0000-0000-000000000001', 'principal', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000004-0000-0000-0000-000000000001', 'deputy_principal', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000005-0000-0000-0000-000000000001', 'deputy_academics', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000006-0000-0000-0000-000000000001', 'director_of_studies', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000007-0000-0000-0000-000000000001', 'senior_master', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- Secondary Department
('10000008-0000-0000-0000-000000000001', 'hod', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000009-0000-0000-0000-000000000001', 'games_master', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000010-0000-0000-0000-000000000001', 'discipline_master', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- Secondary Admin
('10000011-0000-0000-0000-000000000001', 'admin', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000012-0000-0000-0000-000000000001', 'bursar', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000013-0000-0000-0000-000000000001', 'exam_officer', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- Teaching
('10000014-0000-0000-0000-000000000001', 'class_teacher', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000015-0000-0000-0000-000000000001', 'teacher', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- University Leadership
('10000016-0000-0000-0000-000000000001', 'vice_chancellor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000017-0000-0000-0000-000000000001', 'deputy_vice_chancellor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000018-0000-0000-0000-000000000001', 'registrar', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000019-0000-0000-0000-000000000001', 'university_bursar', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- University Faculty
('10000020-0000-0000-0000-000000000001', 'dean', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000021-0000-0000-0000-000000000001', 'associate_dean', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000022-0000-0000-0000-000000000001', 'department_chair', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000023-0000-0000-0000-000000000001', 'program_coordinator', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- University Academic
('10000024-0000-0000-0000-000000000001', 'professor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000025-0000-0000-0000-000000000001', 'associate_professor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000026-0000-0000-0000-000000000001', 'senior_lecturer', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000027-0000-0000-0000-000000000001', 'lecturer', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000028-0000-0000-0000-000000000001', 'assistant_lecturer', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000029-0000-0000-0000-000000000001', 'tutorial_assistant', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- University Support
('10000030-0000-0000-0000-000000000001', 'academic_advisor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000031-0000-0000-0000-000000000001', 'research_assistant', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- TVET Leadership
('10000032-0000-0000-0000-000000000001', 'tvet_principal', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000033-0000-0000-0000-000000000001', 'tvet_deputy', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000034-0000-0000-0000-000000000001', 'tvet_registrar', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- TVET Department
('10000035-0000-0000-0000-000000000001', 'hod_tvet', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000036-0000-0000-0000-000000000001', 'industrial_liaison', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000037-0000-0000-0000-000000000001', 'attachment_coordinator', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- TVET Instructional
('10000038-0000-0000-0000-000000000001', 'chief_instructor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000039-0000-0000-0000-000000000001', 'instructor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000040-0000-0000-0000-000000000001', 'workshop_supervisor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000041-0000-0000-0000-000000000001', 'technician', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- Support Academic
('10000042-0000-0000-0000-000000000001', 'librarian', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000043-0000-0000-0000-000000000001', 'lab_technician', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- Support Welfare
('10000044-0000-0000-0000-000000000001', 'nurse', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000045-0000-0000-0000-000000000001', 'counselor', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000046-0000-0000-0000-000000000001', 'matron', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000047-0000-0000-0000-000000000001', 'patron', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000048-0000-0000-0000-000000000001', 'warden', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- Support Operations
('10000049-0000-0000-0000-000000000001', 'security', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000050-0000-0000-0000-000000000001', 'driver', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000051-0000-0000-0000-000000000001', 'store_keeper', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000052-0000-0000-0000-000000000001', 'cook', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000053-0000-0000-0000-000000000001', 'cleaner', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
-- Users
('10000054-0000-0000-0000-000000000001', 'parent', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999'),
('10000055-0000-0000-0000-000000000001', 'student', '11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999999')
ON CONFLICT DO NOTHING;

COMMIT;
