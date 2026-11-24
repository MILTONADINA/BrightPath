-- BrightPath self-host E2E principals: the one grant-less synthetic staff member the dedicated TOTP-enrolled
-- school administrator (step-up principal) grants and revokes in the list A journeys, plus the preconditions
-- seed/e2e-principals.mjs needs before it touches any auth state.
--
-- Synthetic data only (reserved example.org addresses, reserved 555 numbers). Run only by
-- seed/e2e-principals.mjs, through psql with ON_ERROR_STOP=1, AFTER seed.sh (it reuses that seed's tenant,
-- school and operator). This file never contains a password; the grantee never signs in, so its password is a
-- random value generated here and never leaves the database.
--
-- The step-up principal (synthetic.stepup@example.org) is NOT created here: FR-020 refuses an administrator
-- invitation to an existing account, so its account comes into existence only through the product path (the
-- operator's invitation, the setup ceremony, then acceptance) driven by seed/e2e-principals.mjs.
--
-- Ids continue seed/synthetic-seed.sql's scheme (kind 13 = auth user and profile, 14 = user role, 15 = staff):
-- n = 7 is the grantee (n = 6 is retired: it was the pre-created step-up principal). Idempotent: a rerun updates
-- the same rows.
--
-- No auth state is changed or repaired here (no factor, account or invitation is removed). The run refuses, and
-- rolls back, when the operator (n = 1) or the shared school administrator (n = 2) already has a factor (a factor
-- enrolled by an earlier run or a staging proof has a secret nobody holds), when an account for the step-up
-- address already exists, or when a pending school_administrator invitation for the synthetic school exists (an
-- earlier run stopped part-way): seed a fresh stack and run this before any MFA staging proof. No grant is
-- written here: the step-up principal's school_administrator grant comes only from the product invitation path.

BEGIN;

CREATE OR REPLACE FUNCTION pg_temp.bp_uuid(kind integer, n integer)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ('5e1f' || lpad(to_hex(kind), 4, '0') || '-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid
$$;

-- The base seed must have run: its tenant, school and operator are reused, never created here.
DO $pre$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = pg_temp.bp_uuid(2, 1))
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = pg_temp.bp_uuid(13, 1)) THEN
    RAISE EXCEPTION 'e2e principals: run seed.sh first (synthetic school or operator missing)';
  END IF;
END
$pre$;

CREATE TEMP TABLE bp_e2e_accounts (
  n integer PRIMARY KEY,
  email text NOT NULL,
  full_name text NOT NULL,
  role_label text NOT NULL,
  designation text NOT NULL,
  password text NOT NULL
) ON COMMIT DROP;

INSERT INTO bp_e2e_accounts (n, email, full_name, role_label, designation, password) VALUES
  (7, 'synthetic.grantee@example.org', 'Synthetic Grantee', 'teacher', 'Teacher',
   encode(extensions.gen_random_bytes(24), 'hex'));

INSERT INTO auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change,
  phone_change, phone_change_token, reauthentication_token, email_change_token_current,
  is_sso_user, is_anonymous
)
SELECT
  '00000000-0000-0000-0000-000000000000', pg_temp.bp_uuid(13, a.n), 'authenticated', 'authenticated', a.email,
  extensions.crypt(a.password, extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', a.full_name),
  now(), now(),
  '', '', '', '', '', '', '', '',
  false, false
FROM bp_e2e_accounts a
ON CONFLICT (id) DO UPDATE SET
  encrypted_password = EXCLUDED.encrypted_password,
  email = EXCLUDED.email,
  email_confirmed_at = COALESCE(auth.users.email_confirmed_at, EXCLUDED.email_confirmed_at),
  banned_until = NULL,
  deleted_at = NULL,
  updated_at = now();

INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
SELECT pg_temp.bp_uuid(13, a.n), pg_temp.bp_uuid(13, a.n),
       jsonb_build_object('sub', pg_temp.bp_uuid(13, a.n)::text, 'email', a.email, 'email_verified', true),
       'email', pg_temp.bp_uuid(13, a.n)::text, now(), now(), now()
FROM bp_e2e_accounts a
ON CONFLICT DO NOTHING;

INSERT INTO public.profiles (id, tenant_id, organization_id, school_id, full_name, email, status,
                             must_change_password, email_verified, onboarding_complete)
SELECT pg_temp.bp_uuid(13, a.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(2, 1),
       a.full_name, a.email, 'active', false, true, true
FROM bp_e2e_accounts a
ON CONFLICT (id) DO UPDATE SET
  tenant_id = EXCLUDED.tenant_id,
  organization_id = EXCLUDED.organization_id,
  school_id = EXCLUDED.school_id,
  full_name = EXCLUDED.full_name,
  email = EXCLUDED.email,
  status = 'active',
  must_change_password = false,
  archived_at = NULL,
  updated_at = now();

INSERT INTO public.users (id, tenant_id, email, first_name, last_name, status, email_verified_at)
SELECT pg_temp.bp_uuid(13, a.n), pg_temp.bp_uuid(1, 1), a.email, split_part(a.full_name, ' ', 2),
       substr(a.full_name, length(split_part(a.full_name, ' ', 1)) + length(split_part(a.full_name, ' ', 2)) + 2),
       'active', now()
FROM bp_e2e_accounts a
ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, email = EXCLUDED.email,
  first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name, status = 'active', deleted_at = NULL,
  updated_at = now();

INSERT INTO public.staff (id, tenant_id, organization_id, user_id, staff_number, employee_type, designation,
                          gender, phone, hire_date, profile_id, employment_status)
SELECT pg_temp.bp_uuid(15, a.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(13, a.n),
       'SYN-S' || lpad(a.n::text, 3, '0'), 'full_time', a.designation,
       CASE WHEN a.n % 2 = 0 THEN 'female' ELSE 'male' END,
       '+1555' || lpad((100000 + a.n)::text, 6, '0'), date '2026-01-05', pg_temp.bp_uuid(13, a.n), 'active'
FROM bp_e2e_accounts a
ON CONFLICT (id) DO UPDATE SET designation = EXCLUDED.designation, employment_status = 'active',
  deleted_at = NULL, updated_at = now();

-- Labels only (the MFA population reads them; authority comes from access_grants).
INSERT INTO public.user_roles (id, user_id, tenant_id, organization_id, role)
SELECT pg_temp.bp_uuid(14, a.n), pg_temp.bp_uuid(13, a.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1),
       a.role_label
FROM bp_e2e_accounts a
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, tenant_id = EXCLUDED.tenant_id,
  organization_id = EXCLUDED.organization_id, updated_at = now();

DO $checks$
DECLARE
  got integer;
BEGIN
  SELECT count(*) INTO got FROM public.profiles p JOIN bp_e2e_accounts a ON p.id = pg_temp.bp_uuid(13, a.n)
   WHERE p.status = 'active' AND p.must_change_password = false;
  IF got <> 1 THEN RAISE EXCEPTION 'e2e principals check: active grantee profiles=% want 1', got; END IF;
  SELECT count(*) INTO got FROM auth.mfa_factors
   WHERE user_id IN (pg_temp.bp_uuid(13, 1), pg_temp.bp_uuid(13, 2));
  IF got <> 0 THEN RAISE EXCEPTION 'e2e principals: % factor(s) already enrolled for the operator/administrator; run on a freshly seeded stack, before any MFA staging proof (auth state is never repaired by SQL)', got; END IF;
  SELECT count(*) INTO got FROM auth.users
   WHERE lower(email) IN ('synthetic.stepup@example.org', 'synthetic.grade-approver@example.org') OR id = pg_temp.bp_uuid(13, 6);
  IF got <> 0 THEN RAISE EXCEPTION 'e2e principals: an account for the step-up or grade-approver address already exists, so the administrator invitation would be refused (FR-020); run on a freshly seeded stack (auth state is never repaired by SQL)'; END IF;
  SELECT count(*) INTO got FROM public.identity_invitations
   WHERE tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1) AND state = 'pending'
     AND capability_ceiling_ref = 'ceiling:school_administrator' AND expires_at > now();
  IF got <> 0 THEN RAISE EXCEPTION 'e2e principals: % pending school_administrator invitation(s) for the synthetic school exist (an earlier run stopped part-way); run on a freshly seeded stack', got; END IF;
END
$checks$;

COMMIT;
