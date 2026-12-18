-- Synthetic staging account only, using seed/synthetic-seed.sql's operator account
-- creation pattern (CTO ruling 2026-12-18). NOT a product onboarding journey.
-- No bootstrap, role label, staff record or authority is created here. The password
-- is random, never exported, and this principal never signs in. Insert-only:
-- reruns must never rehome a bound profile or repair a consumed fixture.
BEGIN;
INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  phone_change, phone_change_token, reauthentication_token, email_change_token_current,
  is_sso_user, is_anonymous
) VALUES (
  '00000000-0000-0000-0000-000000000000', '5e1f000d-0000-4000-8000-00000000000b',
  'authenticated', 'authenticated', 'synthetic.platform-grantee@example.org',
  extensions.crypt(encode(extensions.gen_random_bytes(24), 'hex'), extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"full_name":"Synthetic Platform Grantee"}', now(), now(),
  '', '', '', '', '', '', '', '', false, false
) ON CONFLICT (id) DO NOTHING;
INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
VALUES ('5e1f000d-0000-4000-8000-00000000000b', '5e1f000d-0000-4000-8000-00000000000b',
  '{"sub":"5e1f000d-0000-4000-8000-00000000000b","email":"synthetic.platform-grantee@example.org","email_verified":true}',
  'email', '5e1f000d-0000-4000-8000-00000000000b', now(), now(), now())
ON CONFLICT DO NOTHING;
INSERT INTO public.profiles (id, tenant_id, organization_id, school_id, full_name, email, status,
                             must_change_password, email_verified, onboarding_complete)
VALUES ('5e1f000d-0000-4000-8000-00000000000b', NULL, NULL, NULL, 'Synthetic Platform Grantee',
        'synthetic.platform-grantee@example.org', 'active', false, true, true)
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.users (id, tenant_id, email, first_name, last_name, status, email_verified_at)
VALUES ('5e1f000d-0000-4000-8000-00000000000b', NULL, 'synthetic.platform-grantee@example.org',
        'Platform', 'Grantee', 'active', now())
ON CONFLICT (id) DO NOTHING;
COMMIT;
