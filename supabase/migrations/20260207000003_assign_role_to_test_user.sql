-- Ensure the tenant exists first to satisfy foreign key constraint
INSERT INTO public.tenants (id, name, slug, type, country_code)
VALUES ('aa1d6abb-fc2f-433b-8768-2fdd567a064c', 'Test Tenant', 'test-tenant', 'standalone', 'KE')
ON CONFLICT DO NOTHING;

-- Ensure the user exists in auth.users AND public.users table to satisfy foreign key constraints
INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, recovery_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at, phone, phone_confirmed_at, phone_change, phone_change_sent_at, email_change, email_change_sent_at, banned_until, reauthentication_token, reauthentication_sent_at, is_sso_user, deleted_at, is_anonymous)
VALUES ('00000000-0000-0000-0000-000000000000', '498f71d5-4b67-4791-84f3-8b353eb882ac', 'authenticated', 'authenticated', 'admin@test.schoolhub', '', now(), null, now(), '{"provider": "email", "providers": ["email"]}', '{"role": "school_admin"}', false, now(), now(), null, null, '', null, '', null, null, '', null, false, null, false)
ON CONFLICT DO NOTHING;

INSERT INTO public.users (id, email, first_name, last_name, status)
VALUES ('498f71d5-4b67-4791-84f3-8b353eb882ac', 'admin@test.schoolhub', 'Test', 'Admin', 'active')
ON CONFLICT DO NOTHING;

-- Assign school_admin role to test user
INSERT INTO public.user_roles (user_id, role, tenant_id, school_id)
VALUES ('498f71d5-4b67-4791-84f3-8b353eb882ac', 'school_admin', 'aa1d6abb-fc2f-433b-8768-2fdd567a064c', null)
ON CONFLICT DO NOTHING;
