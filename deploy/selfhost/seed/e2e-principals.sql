-- BrightPath self-host E2E principals: the one grant-less synthetic staff member the dedicated TOTP-enrolled
-- school administrator (step-up principal) grants and revokes in the list A journeys, plus the preconditions
-- seed/e2e-principals.mjs needs before it touches any auth state.
--
-- It also writes the P3 guardian/payer fixtures (docs/product/release-profiles/
-- P3_GUARDIAN_STUDENT_PAYER_MATRIX.md, "Ordered build plan" step 9): two sign-in accounts
-- (synthetic.guardian@example.org, synthetic.payer@example.org), a second learner in a SIBLING leaf school of
-- the synthetic tenant, and one learner in a SECOND tenant. Those two learners are scope boundaries only: no
-- relationship is ever recorded for them here or in the script, so a journey that reaches one has failed.
--
-- Synthetic data only (reserved example.org addresses, reserved 555 numbers). Run only by
-- seed/e2e-principals.mjs, through psql with ON_ERROR_STOP=1, AFTER seed.sh (it reuses that seed's tenant,
-- school and operator). This file never contains a password; the grantee never signs in, so its password is a
-- random value generated here and never leaves the database. The guardian/payer passwords arrive as psql
-- variables (:bp_p3_guardian_password, :bp_p3_payer_password) written by the script on stdin, exactly as
-- seed.sh supplies its own; they never reach argv.
--
-- The step-up principal (synthetic.stepup@example.org) is NOT created here: FR-020 refuses an administrator
-- invitation to an existing account, so its account comes into existence only through the product path (the
-- operator's invitation, the setup ceremony, then acceptance) driven by seed/e2e-principals.mjs. Neither is
-- the guardian or payer account created through a product path: the guardian invitation ceremony is UNBUILT
-- (feature-21 open question Q-08, OWNER-INVITE-001 is staff-only), so those two rows are TEST DATA created
-- here and commented as such. Their account rows are not a consent, custody or guardianship proof, and their
-- relationship rows come ONLY from POST /relationships (the same route the backend uses) in the script.
--
-- Ids continue seed/synthetic-seed.sql's scheme (kind 13 = auth user and profile, 14 = user role, 15 = staff):
-- n = 7 is the grantee (n = 6 is retired: it was the pre-created step-up principal); n = 8 and 9 are the
-- guardian and payer accounts. Kind 36 is the guardian record bound to the guardian account; kinds 22-35 are the
-- P3 scope fixtures (see each block). Idempotent: a rerun updates the same rows.
--
-- No auth state is changed or repaired here (no factor, account or invitation is removed). The run refuses, and
-- rolls back, when the operator (n = 1) or the shared school administrator (n = 2) already has a factor (a factor
-- enrolled by an earlier run or a staging proof has a secret nobody holds), when an account for the step-up,
-- grade-approver, guardian or payer address already exists, or when a pending school_administrator invitation
-- for the synthetic school exists (an earlier run stopped part-way): seed a fresh stack and run this before any
-- MFA staging proof. No grant is written here: the step-up principal's school_administrator grant comes only
-- from the product invitation path. No learner_relationships row is written here either (the closing checks
-- prove it): those come only from the product route.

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
  -- The P3 guardian/payer accounts are created below with a fresh random password that the script records.
  -- An account that already exists means an earlier run's password (and TOTP secret) is the one in somebody's
  -- accounts file, so this run refuses instead of silently overwriting a credential it cannot re-issue.
  IF EXISTS (SELECT 1 FROM auth.users
              WHERE lower(email) IN ('synthetic.guardian@example.org', 'synthetic.payer@example.org')) THEN
    RAISE EXCEPTION 'e2e principals: a P3 guardian or payer account already exists (an earlier run created it); seed a fresh stack (auth state is never repaired by SQL)';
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

-- ---------------------------------------------------------------------------------------------------------
-- P3 guardian/payer principals (TEST DATA ONLY).
--
-- The guardian invitation ceremony is unbuilt (feature-21 Q-08; OWNER-INVITE-001 is staff-only), so these two
-- accounts cannot come into existence the way a real guardian would. They are written here so the local
-- staging seed has a synthetic principal to sign in as, and nothing else: no consent, custody, guardianship or
-- payer proof exists in these rows, and neither account holds a relationship (the mjs creates those only
-- through POST /relationships). Passwords arrive as psql variables from the script's stdin.
--
-- The role row is tenant-wide (organization_id NULL), so the guardian is in scope for BOTH leaves of the
-- synthetic tenant. That is what makes the sibling-leaf learner a real test: the learner is in the caller's
-- scope and is still absent, because no relationship is filed at that leaf (matrix rule R14).
-- ---------------------------------------------------------------------------------------------------------
CREATE TEMP TABLE bp_p3_accounts (
  n integer PRIMARY KEY,
  email text NOT NULL,
  full_name text NOT NULL,
  password text NOT NULL
) ON COMMIT DROP;

INSERT INTO bp_p3_accounts (n, email, full_name, password) VALUES
  (8, 'synthetic.guardian@example.org', 'Synthetic Guardian', :'bp_p3_guardian_password'),
  (9, 'synthetic.payer@example.org',    'Synthetic Payer',    :'bp_p3_payer_password');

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
FROM bp_p3_accounts a;

INSERT INTO auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
SELECT pg_temp.bp_uuid(13, a.n), pg_temp.bp_uuid(13, a.n),
       jsonb_build_object('sub', pg_temp.bp_uuid(13, a.n)::text, 'email', a.email, 'email_verified', true),
       'email', pg_temp.bp_uuid(13, a.n)::text, now(), now(), now()
FROM bp_p3_accounts a;

INSERT INTO public.profiles (id, tenant_id, organization_id, school_id, full_name, email, status,
                             must_change_password, email_verified, onboarding_complete)
SELECT pg_temp.bp_uuid(13, a.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(2, 1),
       a.full_name, a.email, 'active', false, true, true
FROM bp_p3_accounts a;

INSERT INTO public.users (id, tenant_id, email, first_name, last_name, status, email_verified_at)
SELECT pg_temp.bp_uuid(13, a.n), pg_temp.bp_uuid(1, 1), a.email, split_part(a.full_name, ' ', 2),
       substr(a.full_name, length(split_part(a.full_name, ' ', 1)) + length(split_part(a.full_name, ' ', 2)) + 2),
       'active', now()
FROM bp_p3_accounts a;

INSERT INTO public.user_roles (id, user_id, tenant_id, organization_id, role)
SELECT pg_temp.bp_uuid(14, a.n), pg_temp.bp_uuid(13, a.n), pg_temp.bp_uuid(1, 1), NULL, 'parent'
FROM bp_p3_accounts a;

-- ---------------------------------------------------------------------------------------------------------
-- P3 guardian record (TEST DATA ONLY). The guardian's AUTHORITY is the live learner_relationships row the mjs
-- creates through POST /relationships with party_type "principal"; this row exists because two disclosure paths
-- still read the LEGACY binding before they consult the live one (matrix G-05: class info and the consent
-- representative check, and ParentChildGuard.isParentLinkedToStudent, which requires a legacy link before
-- liveGuardianPath is asked). Without it the guardian's own dashboard reads (grades/attendance) answer 403 and
-- the journey could not observe the learner at all. It is the same shape the base seed writes for its 60
-- guardian records (seed/synthetic-seed.sql kind 9, there with user_id NULL), bound to the synthetic account.
-- The student_guardians LINK is created through POST /guardians/link by the script, never here.
-- The payer gets NO guardian record: P-02 is the payer who is not a guardian.
-- ---------------------------------------------------------------------------------------------------------
INSERT INTO public.guardians (id, tenant_id, user_id, first_name, last_name, phone_primary, email,
                              preferred_language, sms_opt_in, email_opt_in)
VALUES (pg_temp.bp_uuid(36, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(13, 8), 'Synthetic', 'Guardian',
        '+1555900001', 'synthetic.guardian@example.org', 'en', false, false);

-- ---------------------------------------------------------------------------------------------------------
-- P3 scope fixtures. Two learners a relationship must never reach:
--   kind 22-27  a SIBLING leaf school of the synthetic tenant (its own org/school, grade level, class,
--               section, learner and enrolment) - same tenant, different leaf.
--   kind 28-35  a SECOND tenant with the same shape and one learner - a different tenant entirely.
-- Both are ordinary rows of their tenant/leaf, so a scope check that admits them admits a stranger.
-- ---------------------------------------------------------------------------------------------------------
INSERT INTO public.organizations (id, tenant_id, name, type, code, is_active)
VALUES (pg_temp.bp_uuid(22, 1), pg_temp.bp_uuid(1, 1), 'Synthetic Sibling Leaf School', 'school', 'SYN-SIB-001', true);

INSERT INTO public.schools (id, tenant_id, organization_id, name, code, type, level, country, is_active)
VALUES (pg_temp.bp_uuid(22, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(22, 1), 'Synthetic Sibling Leaf School',
        'SYN-SIB-001', 'day', 'secondary', 'KE', true);

INSERT INTO public.grade_levels (id, tenant_id, organization_id, name, code, level, education_level, is_active)
VALUES (pg_temp.bp_uuid(23, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(22, 1), 'Synthetic Sibling Grade 7',
        'SIB-G7', 7, 'primary', true);

INSERT INTO public.classes (id, tenant_id, organization_id, academic_year_id, grade_level_id, name, code,
                            capacity, is_active)
VALUES (pg_temp.bp_uuid(24, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(22, 1), pg_temp.bp_uuid(3, 1),
        pg_temp.bp_uuid(23, 1), 'Synthetic Sibling Grade 7 S', 'SIB7S', 30, true);

INSERT INTO public.class_sections (id, tenant_id, name, code, academic_year_id, capacity, is_active,
                                   grade_level_id, class_id)
VALUES (pg_temp.bp_uuid(25, 1), pg_temp.bp_uuid(1, 1), 'Synthetic Sibling Grade 7 S', 'SIB7S',
        pg_temp.bp_uuid(3, 1), 30, true, pg_temp.bp_uuid(23, 1), pg_temp.bp_uuid(24, 1));

INSERT INTO public.students (id, tenant_id, organization_id, admission_number, first_name, last_name,
                             date_of_birth, gender, enrollment_date, current_status)
VALUES (pg_temp.bp_uuid(26, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(22, 1), 'SYN-9001', 'Sibling',
        'Leaflearner', date '2014-05-01', 'female', current_date - 60, 'active');

INSERT INTO public.student_enrollments (id, tenant_id, student_id, academic_year_id, grade_level_id,
                                        class_section_id, status, enrollment_date)
VALUES (pg_temp.bp_uuid(27, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(26, 1), pg_temp.bp_uuid(3, 1),
        pg_temp.bp_uuid(23, 1), pg_temp.bp_uuid(25, 1), 'enrolled', current_date - 60);

INSERT INTO public.tenants (id, slug, name, type, status, subscription_status, country_code, currency, timezone, is_active)
VALUES (pg_temp.bp_uuid(28, 1), 'synthetic-p3-second-tenant', 'Synthetic P3 Second Tenant', 'standalone', 'active',
        'active', 'NG', 'NGN', 'Africa/Lagos', true);

INSERT INTO public.organizations (id, tenant_id, name, type, code, is_active)
VALUES (pg_temp.bp_uuid(29, 1), pg_temp.bp_uuid(28, 1), 'Synthetic Other Tenant School', 'school', 'SYN-XT-001', true);

INSERT INTO public.schools (id, tenant_id, organization_id, name, code, type, level, country, is_active)
VALUES (pg_temp.bp_uuid(29, 1), pg_temp.bp_uuid(28, 1), pg_temp.bp_uuid(29, 1), 'Synthetic Other Tenant School',
        'SYN-XT-001', 'day', 'secondary', 'NG', true);

INSERT INTO public.academic_years (id, tenant_id, name, start_date, end_date, is_current, status)
VALUES (pg_temp.bp_uuid(30, 1), pg_temp.bp_uuid(28, 1), 'Synthetic Other Tenant Year',
        current_date - 60, current_date + 260, true, 'active');

INSERT INTO public.grade_levels (id, tenant_id, organization_id, name, code, level, education_level, is_active)
VALUES (pg_temp.bp_uuid(31, 1), pg_temp.bp_uuid(28, 1), pg_temp.bp_uuid(29, 1), 'Synthetic Other Grade 7',
        'XT-G7', 7, 'primary', true);

INSERT INTO public.classes (id, tenant_id, organization_id, academic_year_id, grade_level_id, name, code,
                            capacity, is_active)
VALUES (pg_temp.bp_uuid(32, 1), pg_temp.bp_uuid(28, 1), pg_temp.bp_uuid(29, 1), pg_temp.bp_uuid(30, 1),
        pg_temp.bp_uuid(31, 1), 'Synthetic Other Grade 7 X', 'XT7X', 30, true);

INSERT INTO public.class_sections (id, tenant_id, name, code, academic_year_id, capacity, is_active,
                                   grade_level_id, class_id)
VALUES (pg_temp.bp_uuid(33, 1), pg_temp.bp_uuid(28, 1), 'Synthetic Other Grade 7 X', 'XT7X',
        pg_temp.bp_uuid(30, 1), 30, true, pg_temp.bp_uuid(31, 1), pg_temp.bp_uuid(32, 1));

INSERT INTO public.students (id, tenant_id, organization_id, admission_number, first_name, last_name,
                             date_of_birth, gender, enrollment_date, current_status)
VALUES (pg_temp.bp_uuid(34, 1), pg_temp.bp_uuid(28, 1), pg_temp.bp_uuid(29, 1), 'SYN-XT-0001', 'Other',
        'Tenantlearner', date '2014-06-01', 'male', current_date - 60, 'active');

INSERT INTO public.student_enrollments (id, tenant_id, student_id, academic_year_id, grade_level_id,
                                        class_section_id, status, enrollment_date)
VALUES (pg_temp.bp_uuid(35, 1), pg_temp.bp_uuid(28, 1), pg_temp.bp_uuid(34, 1), pg_temp.bp_uuid(30, 1),
        pg_temp.bp_uuid(31, 1), pg_temp.bp_uuid(33, 1), 'enrolled', current_date - 60);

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

  -- P3 principals: both sign-in accounts and their tenant-wide parent rows exist, exactly once.
  SELECT count(*) INTO got FROM public.profiles p JOIN bp_p3_accounts a ON p.id = pg_temp.bp_uuid(13, a.n)
   WHERE p.status = 'active' AND p.must_change_password = false AND p.tenant_id = pg_temp.bp_uuid(1, 1);
  IF got <> 2 THEN RAISE EXCEPTION 'e2e principals check: active P3 guardian/payer profiles=% want 2', got; END IF;
  SELECT count(*) INTO got FROM auth.users u JOIN bp_p3_accounts a ON u.id = pg_temp.bp_uuid(13, a.n)
   WHERE u.encrypted_password IS NOT NULL AND u.email_confirmed_at IS NOT NULL;
  IF got <> 2 THEN RAISE EXCEPTION 'e2e principals check: confirmed P3 sign-in users=% want 2', got; END IF;
  SELECT count(*) INTO got FROM public.user_roles r JOIN bp_p3_accounts a ON r.user_id = pg_temp.bp_uuid(13, a.n)
   WHERE r.role = 'parent' AND r.tenant_id = pg_temp.bp_uuid(1, 1) AND r.organization_id IS NULL;
  IF got <> 2 THEN RAISE EXCEPTION 'e2e principals check: tenant-wide parent role rows=% want 2', got; END IF;

  -- The guardian record is bound to the guardian account and to nobody else; the payer has none (P-02).
  SELECT count(*) INTO got FROM public.guardians
   WHERE id = pg_temp.bp_uuid(36, 1) AND tenant_id = pg_temp.bp_uuid(1, 1) AND user_id = pg_temp.bp_uuid(13, 8);
  IF got <> 1 THEN RAISE EXCEPTION 'e2e principals check: guardian record bound to the guardian account=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.guardians WHERE user_id = pg_temp.bp_uuid(13, 9);
  IF got <> 0 THEN RAISE EXCEPTION 'e2e principals check: the payer must hold no guardian record (P-02), found %', got; END IF;
  -- The legacy student_guardians link is the script's (POST /guardians/link), never this file's.
  SELECT count(*) INTO got FROM public.student_guardians WHERE guardian_id = pg_temp.bp_uuid(36, 1);
  IF got <> 0 THEN RAISE EXCEPTION 'e2e principals check: % legacy student_guardians row(s) written by SQL; the link comes only from the product route', got; END IF;

  -- P3 scope fixtures: the sibling leaf exists inside the synthetic tenant, the second tenant exists with its
  -- own learner, and neither learner is enrolled at the synthetic school.
  SELECT count(*) INTO got FROM public.schools
   WHERE id = pg_temp.bp_uuid(22, 1) AND tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(22, 1);
  IF got <> 1 THEN RAISE EXCEPTION 'e2e principals check: sibling leaf school=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.students s
    JOIN public.student_enrollments e ON e.student_id = s.id AND e.tenant_id = s.tenant_id AND e.status = 'enrolled'
   WHERE s.id = pg_temp.bp_uuid(26, 1) AND s.tenant_id = pg_temp.bp_uuid(1, 1)
     AND s.organization_id = pg_temp.bp_uuid(22, 1);
  IF got <> 1 THEN RAISE EXCEPTION 'e2e principals check: sibling leaf enrolled learner=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.tenants WHERE id = pg_temp.bp_uuid(28, 1) AND status = 'active';
  IF got <> 1 THEN RAISE EXCEPTION 'e2e principals check: second tenant=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.students s
    JOIN public.student_enrollments e ON e.student_id = s.id AND e.tenant_id = s.tenant_id AND e.status = 'enrolled'
   WHERE s.id = pg_temp.bp_uuid(34, 1) AND s.tenant_id = pg_temp.bp_uuid(28, 1);
  IF got <> 1 THEN RAISE EXCEPTION 'e2e principals check: cross-tenant enrolled learner=% want 1', got; END IF;

  -- The relationship rows are the script's only (POST /relationships): this file must write none.
  SELECT count(*) INTO got FROM public.learner_relationships
   WHERE party_id IN (pg_temp.bp_uuid(13, 8), pg_temp.bp_uuid(13, 9))
      OR learner_id IN (pg_temp.bp_uuid(26, 1), pg_temp.bp_uuid(34, 1));
  IF got <> 0 THEN RAISE EXCEPTION 'e2e principals check: % learner_relationships row(s) written by SQL; relationships come only from the product route', got; END IF;
END
$checks$;

COMMIT;
