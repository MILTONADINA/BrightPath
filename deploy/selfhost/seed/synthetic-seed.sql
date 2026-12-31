-- BrightPath self-host synthetic seed: one school, one academic year, three classes, 60 learners, guardian
-- records (no logins), one published fee version, and one staff account per V1 role.
--
-- Synthetic data only: invented names, reserved example.org addresses, reserved 555 phone numbers.
-- Run only by seed.sh, through psql with ON_ERROR_STOP=1, after migrate.sh and after GoTrue has created
-- auth.users. seed.sh sends five psql variables first: seed_pw_operator, seed_pw_admin, seed_pw_teacher,
-- seed_pw_preparer, seed_pw_approver. This file never contains a password.
--
-- Idempotent. Every row has a fixed id from pg_temp.bp_uuid, so a rerun updates the same rows and creates none.
-- The published fee version is insert-only (fee_policy_versions_guard forbids changing a published row), so a
-- rerun leaves it in place. The whole file is one transaction, and the closing checks abort it on any mismatch.

BEGIN;

CREATE OR REPLACE FUNCTION pg_temp.bp_uuid(kind integer, n integer)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ('5e1f' || lpad(to_hex(kind), 4, '0') || '-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid
$$;

-- The academic calendar is relative to the day the seed runs, so today always falls inside the current academic
-- year and term. The attendance and grade journeys act on "today", and the product refuses future session dates,
-- so a fixed calendar that has not started (or has ended) would leave every roster empty. Shape: the year starts
-- 60 days ago and ends in 260 days; term 1 runs from the year start to 60 days ahead; the CAT and the end-term
-- exam fall 40 and 10 days ago; enrolment starts on the first day of the year.
CREATE OR REPLACE FUNCTION pg_temp.bp_day(offset_days integer)
RETURNS date
LANGUAGE sql
STABLE
AS $$
  SELECT current_date + offset_days
$$;

-- Kinds: 1 tenant, 2 organization (= school), 3 academic year, 4 grade level, 5 class, 6 class section,
-- 7 learner, 8 enrolment, 9 guardian, 10 learner-guardian link, 11 fee version, 12 fee policy id,
-- 13 auth user and profile, 14 user role, 15 staff, 16 fee structure, 17 plan catalog and tenant
-- subscription, 18 term, 19 subject, 20 class subject, 21 assessment.

CREATE TEMP TABLE bp_accounts (
  n integer PRIMARY KEY,
  email text NOT NULL,
  full_name text NOT NULL,
  role_label text,
  designation text,
  password text
) ON COMMIT DROP;

INSERT INTO bp_accounts (n, email, full_name, role_label, designation, password) VALUES
  (1, 'synthetic.operator@example.org',  'Synthetic Platform Operator',  'platform_admin', NULL,                   :'seed_pw_operator'),
  (2, 'synthetic.admin@example.org',     'Synthetic School Administrator', 'admin',      'School Administrator',  :'seed_pw_admin'),
  (3, 'synthetic.teacher@example.org',   'Synthetic Teacher',            'teacher',        'Teacher',              :'seed_pw_teacher'),
  (4, 'synthetic.preparer@example.org',  'Synthetic Finance Preparer',   'finance',        'Finance Preparer',     :'seed_pw_preparer'),
  (5, 'synthetic.approver@example.org',  'Synthetic Finance Approver',   'bursar',         'Finance Approver',     :'seed_pw_approver');

-- 1. Sign-in identities (GoTrue). bcrypt via pgcrypto; token columns are empty strings, not NULL, because GoTrue
--    scans them into non-null strings.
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
FROM bp_accounts a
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
FROM bp_accounts a
ON CONFLICT DO NOTHING;

-- 2. Tenant, school (organization leaf plus one school row), academic year and grade level.
-- Fixed synthetic capacity, not a release-profile/product limit. List-A consumes at most five learners
-- per run (two roster cases, withdrawal bootstrap, single onboarding, placement onboarding).
-- Do not derive/increase this cap from consumption on each journey run. See list-a-capacity.sql.
INSERT INTO public.tenants (id, slug, name, type, status, subscription_status, country_code, currency, timezone, is_active, max_students)
VALUES (pg_temp.bp_uuid(1, 1), 'synthetic-demo-school', 'Synthetic Demo School', 'standalone', 'active',
        'active', 'KE', 'KES', 'Africa/Nairobi', true, 200)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = 'active', is_active = true,
  max_students = EXCLUDED.max_students, updated_at = now();

-- Access: SubscriptionGuard reads tenant_subscription, not tenants.subscription_status. Without a row every
-- tenant request answers 402 SUBSCRIPTION.INACTIVE. The plan is synthetic and zero-cost (real plans and prices
-- are an owner decision); the subscription follows the provisioning rule in owner-network.service.ts: a
-- zero-cost plan starts 'active' with a one-month period. A rerun renews the period.
INSERT INTO public.plan_catalog (id, name, display_name, monthly_price_cents, is_active)
VALUES (pg_temp.bp_uuid(17, 1), 'synthetic-staging-zero-cost', 'Synthetic staging plan (zero cost)', 0, true)
ON CONFLICT (name) DO UPDATE SET monthly_price_cents = 0, is_active = true, updated_at = now();

INSERT INTO public.tenant_subscription (id, tenant_id, plan_id, status, current_period_start, current_period_end)
SELECT pg_temp.bp_uuid(17, 2), pg_temp.bp_uuid(1, 1), p.id, 'active', now(), now() + interval '1 month'
FROM public.plan_catalog p WHERE p.name = 'synthetic-staging-zero-cost'
ON CONFLICT (tenant_id) DO UPDATE SET plan_id = EXCLUDED.plan_id, status = 'active',
  current_period_start = EXCLUDED.current_period_start, current_period_end = EXCLUDED.current_period_end,
  updated_at = now();

-- List A row 3 (BP-SAAS-ACTIVATE-001): one approved, no-charge offer addressed to the synthetic tenant, so the
-- operator's activation screen has terms to choose (GET /platform/tenants/:tenantId/activation-offers lists
-- exactly the offers POST .../subscriptions accepts). It mirrors the decided OWNER-COMMERCIAL-001 Option A shape
-- (no-charge agreement, billing period 'agreement') with SYNTHETIC values; it is not the signed agreement and
-- no production offer may be copied from it. O-36-6: with a solo operator the written terms are the approval
-- record and the row cites them; the second-person CHECK is met by a fixed synthetic author id that is not an
-- account (kind 46, n = 2) and the synthetic operator (kind 13, n = 1) as approver. The entitlement keys are not
-- specified anywhere yet, so the object is empty. commercial_offers_immutable forbids changing an approved row,
-- so a rerun keeps the first insert. The window is relative to the seed run: a staging stack is seeded fresh.
-- entitlement_ends_at (migration 20261129120300) is the explicit entitlement term activation copies into
-- tenant_subscription.current_period_end (OWNER_DECISIONS_2026-10-07.md:2541); an offer without it is refused.
-- The value is SYNTHETIC and relative (210 days, after the offer window), not the decided 2027-06-30. A stack
-- seeded before that migration keeps its term-less v1 row (insert-only), so activation refuses it: reseed fresh.
INSERT INTO public.commercial_offers (id, offer_key, version, plan_code, tenant_id, cohort, country_code, currency,
  price_amount, billing_period, tax_code, tax_rate, entitlements, trial_days, trial_conversion, terms_ref, state,
  authored_by, approved_by, approved_at, valid_from, valid_to, entitlement_ends_at, intent_id, request_digest)
VALUES (pg_temp.bp_uuid(46, 1), 'synthetic-staging-no-charge', 1, 'synthetic-staging-zero-cost', pg_temp.bp_uuid(1, 1),
        NULL, 'KE', 'KES', 0, 'agreement', 'EXEMPT', 0, '{}'::jsonb, NULL, NULL,
        'SYNTHETIC staging rehearsal of OWNER-COMMERCIAL-001 Option A (no-charge); not the signed agreement',
        'approved', pg_temp.bp_uuid(46, 2), pg_temp.bp_uuid(13, 1), now(), now() - interval '1 day',
        now() + interval '180 days', now() + interval '210 days', 'seed:synthetic-staging-no-charge:v1',
        encode(sha256(convert_to('seed:synthetic-staging-no-charge:v1', 'UTF8')), 'hex'))
ON CONFLICT (offer_key, version) DO NOTHING;

INSERT INTO public.organizations (id, tenant_id, name, type, code, is_active)
VALUES (pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(1, 1), 'Synthetic Day School', 'school', 'SYN-DS-001', true)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, is_active = true, updated_at = now();

INSERT INTO public.schools (id, tenant_id, organization_id, name, code, type, level, country, is_active)
VALUES (pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'Synthetic Day School', 'SYN-DS-001',
        'day', 'secondary', 'KE', true)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, is_active = true, updated_at = now();

INSERT INTO public.academic_years (id, tenant_id, name, start_date, end_date, is_current, status)
VALUES (pg_temp.bp_uuid(3, 1), pg_temp.bp_uuid(1, 1), 'Synthetic Academic Year',
        pg_temp.bp_day(-60), pg_temp.bp_day(260), true, 'active')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date,
  is_current = true, status = 'active', updated_at = now();

INSERT INTO public.grade_levels (id, tenant_id, organization_id, name, code, level, education_level, is_active)
VALUES (pg_temp.bp_uuid(4, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'Synthetic Grade 7', 'G7', 7,
        'primary', true)
ON CONFLICT (id) DO UPDATE SET is_active = true, updated_at = now();

-- 3. Profiles. The operator is global (no tenant, no school). Everyone else belongs to the one school.
INSERT INTO public.profiles (id, tenant_id, organization_id, school_id, full_name, email, status,
                             must_change_password, email_verified, onboarding_complete)
SELECT pg_temp.bp_uuid(13, a.n),
       CASE WHEN a.n = 1 THEN NULL ELSE pg_temp.bp_uuid(1, 1) END,
       CASE WHEN a.n = 1 THEN NULL ELSE pg_temp.bp_uuid(2, 1) END,
       CASE WHEN a.n = 1 THEN NULL ELSE pg_temp.bp_uuid(2, 1) END,
       a.full_name, a.email, 'active', false, true, true
FROM bp_accounts a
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

-- 3b. Legacy public.users rows. staff.user_id still references public.users(id), so each account needs the same id
--     here. password_hash stays NULL: GoTrue holds the credential, and this table is not a sign-in source.
INSERT INTO public.users (id, tenant_id, email, first_name, last_name, status, email_verified_at)
SELECT pg_temp.bp_uuid(13, a.n),
       CASE WHEN a.n = 1 THEN NULL ELSE pg_temp.bp_uuid(1, 1) END,
       a.email, split_part(a.full_name, ' ', 2),
       substr(a.full_name, length(split_part(a.full_name, ' ', 1)) + length(split_part(a.full_name, ' ', 2)) + 2),
       'active', now()
FROM bp_accounts a
ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, email = EXCLUDED.email,
  first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name, status = 'active', deleted_at = NULL,
  updated_at = now();

-- 4. Staff: one record for each school account (the operator has no school staff record).
INSERT INTO public.staff (id, tenant_id, organization_id, user_id, staff_number, employee_type, designation,
                          gender, phone, hire_date, profile_id, employment_status)
SELECT pg_temp.bp_uuid(15, a.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(13, a.n),
       'SYN-S' || lpad(a.n::text, 3, '0'), 'full_time', a.designation,
       CASE WHEN a.n % 2 = 0 THEN 'female' ELSE 'male' END,
       '+1555' || lpad((100000 + a.n)::text, 6, '0'), date '2026-01-05', pg_temp.bp_uuid(13, a.n), 'active'
FROM bp_accounts a
WHERE a.n > 1
ON CONFLICT (id) DO UPDATE SET designation = EXCLUDED.designation, employment_status = 'active',
  deleted_at = NULL, updated_at = now();

-- 5. Three classes, each with one class section (the enrolment target), taught in grade 7.
INSERT INTO public.classes (id, tenant_id, organization_id, academic_year_id, grade_level_id, name, code,
                            class_teacher_id, capacity, is_active)
SELECT pg_temp.bp_uuid(5, c.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(3, 1),
       pg_temp.bp_uuid(4, 1), 'Synthetic Grade 7' || ' ' || c.letter, '7' || c.letter,
       CASE WHEN c.n = 1 THEN pg_temp.bp_uuid(15, 3) ELSE NULL END, 30, true
FROM (VALUES (1, 'A'), (2, 'B'), (3, 'C')) AS c(n, letter)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, code = EXCLUDED.code,
  class_teacher_id = EXCLUDED.class_teacher_id, is_active = true, updated_at = now();

INSERT INTO public.class_sections (id, tenant_id, name, code, academic_year_id, capacity, is_active,
                                   grade_level_id, class_id)
SELECT pg_temp.bp_uuid(6, c.n), pg_temp.bp_uuid(1, 1), 'Synthetic Grade 7 ' || c.letter, '7' || c.letter,
       pg_temp.bp_uuid(3, 1), 30, true, pg_temp.bp_uuid(4, 1), pg_temp.bp_uuid(5, c.n)
FROM (VALUES (1, 'A'), (2, 'B'), (3, 'C')) AS c(n, letter)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, is_active = true, updated_at = now();

-- 5b. Academic term, subjects, class-subject assignments and draft assessments. The gradebook shows
--     assessments per class+subject, so each of the three seeded sections gets the same three subjects
--     (Mathematics, English, Kiswahili), taught by the seeded teacher, with two draft assessments each
--     (one CAT, one end-term exam). No grades are entered here: a teacher enters them in the portal.
INSERT INTO public.terms (id, tenant_id, academic_year_id, name, number, start_date, end_date, is_current)
VALUES (pg_temp.bp_uuid(18, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(3, 1),
        'Synthetic Term 1', 1, pg_temp.bp_day(-60), pg_temp.bp_day(60), true)
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date,
  is_current = true;

INSERT INTO public.subjects (id, tenant_id, name, code, category, is_active)
VALUES
  (pg_temp.bp_uuid(19, 1), pg_temp.bp_uuid(1, 1), 'Mathematics', 'MATH', 'core', true),
  (pg_temp.bp_uuid(19, 2), pg_temp.bp_uuid(1, 1), 'English', 'ENG', 'core', true),
  (pg_temp.bp_uuid(19, 3), pg_temp.bp_uuid(1, 1), 'Kiswahili', 'KIS', 'core', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.class_subjects (id, tenant_id, class_section_id, subject_id, teacher_id)
SELECT pg_temp.bp_uuid(20, (c.n - 1) * 3 + s.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(6, c.n),
       pg_temp.bp_uuid(19, s.n), pg_temp.bp_uuid(13, 3)
FROM (VALUES (1, 'A'), (2, 'B'), (3, 'C')) AS c(n, letter)
CROSS JOIN (VALUES (1, 'Mathematics'), (2, 'English'), (3, 'Kiswahili')) AS s(n, name)
ON CONFLICT (id) DO NOTHING;

-- assessments.class_section_id FKs to classes.id (the parent class), not class_sections.id: the backend
-- resolves a submitted section id to its parent class before persisting (assessment-tenant-guard.ts).
INSERT INTO public.assessments (
  id, tenant_id, organization_id, term_id, name, type, weight, max_marks, max_marks_exact,
  passing_marks, due_date, is_published, status, workflow_status, class_section_id, subject_id, date
)
SELECT
  pg_temp.bp_uuid(21, ((c.n - 1) * 3 + (s.n - 1)) * 2 + a.k),
  pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(18, 1),
  'Synthetic Grade 7' || c.letter || ' ' || s.name || ' ' ||
    (CASE WHEN a.k = 1 THEN 'CAT 1' ELSE 'End-Term Exam' END),
  CASE WHEN a.k = 1 THEN 'cat' ELSE 'exam' END,
  CASE WHEN a.k = 1 THEN 30.00 ELSE 70.00 END,
  CASE WHEN a.k = 1 THEN 30 ELSE 100 END,
  CASE WHEN a.k = 1 THEN 30.0000 ELSE 100.0000 END,
  CASE WHEN a.k = 1 THEN 15.00 ELSE 40.00 END,
  CASE WHEN a.k = 1 THEN pg_temp.bp_day(-40) ELSE pg_temp.bp_day(-10) END,
  false, 'draft', 'draft',
  pg_temp.bp_uuid(5, c.n), pg_temp.bp_uuid(19, s.n),
  CASE WHEN a.k = 1 THEN pg_temp.bp_day(-40) ELSE pg_temp.bp_day(-10) END
FROM (VALUES (1, 'A'), (2, 'B'), (3, 'C')) AS c(n, letter)
CROSS JOIN (VALUES (1, 'Mathematics'), (2, 'English'), (3, 'Kiswahili')) AS s(n, name)
CROSS JOIN (VALUES (1), (2)) AS a(k)
ON CONFLICT (id) DO NOTHING;

-- 6. Sixty learners, twenty per class. Names are invented from fixed lists; dates are synthetic.
INSERT INTO public.students (id, tenant_id, organization_id, admission_number, first_name, last_name,
                             date_of_birth, gender, enrollment_date, current_status)
SELECT pg_temp.bp_uuid(7, s.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1),
       'SYN-' || lpad(s.n::text, 4, '0'),
       (ARRAY['Amara','Brian','Chipo','Daniel','Esi','Farah','Grace','Hassan','Ifeoma','Joseph','Kofi','Lindiwe'])[((s.n - 1) % 12) + 1],
       (ARRAY['Achieng','Bello','Chanda','Dube','Eze','Fofana','Gathoni','Kamau','Lungu','Mensah','Ndlovu','Otieno'])[((s.n * 7 - 1) % 12) + 1],
       date '2014-01-01' + ((s.n * 37) % 365),
       CASE WHEN s.n % 2 = 0 THEN 'female' ELSE 'male' END,
       pg_temp.bp_day(-60), 'active'
FROM generate_series(1, 60) AS s(n)
ON CONFLICT (id) DO UPDATE SET first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name,
  enrollment_date = EXCLUDED.enrollment_date, current_status = 'active', deleted_at = NULL, updated_at = now();

-- Three more learners on school records but NOT enrolled in any academic year: the roster batch screen
-- (which enrols learners already on school records) needs them to save. No student_enrollments rows.
INSERT INTO public.students (id, tenant_id, organization_id, admission_number, first_name, last_name,
                             date_of_birth, gender, enrollment_date, current_status)
VALUES
  (pg_temp.bp_uuid(7, 61), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'SYN-0061', 'Amara', 'Unenrolled',
   date '2014-02-01', 'female', pg_temp.bp_day(-60), 'active'),
  (pg_temp.bp_uuid(7, 62), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'SYN-0062', 'Brian', 'Unenrolled',
   date '2014-03-01', 'male', pg_temp.bp_day(-60), 'active'),
  (pg_temp.bp_uuid(7, 63), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'SYN-0063', 'Chipo', 'Unenrolled',
   date '2014-04-01', 'female', pg_temp.bp_day(-60), 'active')
ON CONFLICT (id) DO UPDATE SET first_name = EXCLUDED.first_name, last_name = EXCLUDED.last_name,
  enrollment_date = EXCLUDED.enrollment_date, current_status = 'active', deleted_at = NULL, updated_at = now();

INSERT INTO public.student_enrollments (id, tenant_id, student_id, academic_year_id, grade_level_id,
                                        class_section_id, status, enrollment_date)
SELECT pg_temp.bp_uuid(8, s.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(7, s.n), pg_temp.bp_uuid(3, 1),
       pg_temp.bp_uuid(4, 1), pg_temp.bp_uuid(6, ((s.n - 1) / 20) + 1), 'enrolled', pg_temp.bp_day(-60)
FROM generate_series(1, 60) AS s(n)
ON CONFLICT (id) DO UPDATE SET class_section_id = EXCLUDED.class_section_id, status = 'enrolled',
  enrollment_date = EXCLUDED.enrollment_date, deleted_at = NULL, updated_at = now();

-- 7. Guardians are records only: user_id stays NULL, so no guardian can sign in.
INSERT INTO public.guardians (id, tenant_id, user_id, first_name, last_name, phone_primary, email,
                              preferred_language, sms_opt_in, email_opt_in)
SELECT pg_temp.bp_uuid(9, s.n), pg_temp.bp_uuid(1, 1), NULL,
       (ARRAY['Adaeze','Bongani','Comfort','Dumisani','Ekow','Fatuma','Gift','Halima','Isaac','Janet','Khadija','Lerato'])[((s.n - 1) % 12) + 1],
       (ARRAY['Achieng','Bello','Chanda','Dube','Eze','Fofana','Gathoni','Kamau','Lungu','Mensah','Ndlovu','Otieno'])[((s.n * 7 - 1) % 12) + 1],
       '+1555' || lpad((200000 + s.n)::text, 6, '0'),
       'synthetic.guardian' || lpad(s.n::text, 3, '0') || '@example.org',
       'en', true, true
FROM generate_series(1, 60) AS s(n)
ON CONFLICT (id) DO UPDATE SET user_id = NULL, updated_at = now();

INSERT INTO public.student_guardians (id, tenant_id, student_id, guardian_id, relationship,
                                      is_primary_contact, is_emergency_contact, can_pickup)
SELECT pg_temp.bp_uuid(10, s.n), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(7, s.n), pg_temp.bp_uuid(9, s.n),
       'Parent', true, true, true
FROM generate_series(1, 60) AS s(n)
ON CONFLICT (id) DO UPDATE SET relationship = EXCLUDED.relationship, updated_at = now();

-- 8. Fee structures, then one published fee policy version that snapshots them. Published rows are
--    immutable, so the policy insert is DO NOTHING on a rerun.
INSERT INTO public.fee_structures (id, tenant_id, organization_id, academic_year_id, name, category, amount,
                                   billing_frequency, grade_level_id, is_mandatory, is_active, fee_type)
VALUES
  (pg_temp.bp_uuid(16, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(3, 1),
   'Synthetic Tuition', 'tuition', 30000.00, 'annual', pg_temp.bp_uuid(4, 1), true, true, 'tuition'),
  (pg_temp.bp_uuid(16, 2), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(3, 1),
   'Synthetic Activity Levy', 'admin', 1500.00, 'annual', pg_temp.bp_uuid(4, 1), true, true, 'levy')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, amount = EXCLUDED.amount, is_active = true, updated_at = now();

INSERT INTO public.fee_policy_versions (
  id, tenant_id, policy_id, status, revision, version_no, organization_id, academic_year_id, name,
  cohort_grade_level_id, cohort_all_grades, currency, due_rule, due_offset, discount_precedence,
  fee_structure_ids, lines, created_by, updated_by, published_by, published_at)
VALUES (
  pg_temp.bp_uuid(11, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(12, 1), 'published', 1, 1,
  pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(3, 1), 'Synthetic Grade 7 Fee Schedule 2027',
  pg_temp.bp_uuid(4, 1), false, 'KES', 'day_of_month', 10,
  -- Publish validation needs at least one precedence entry, and V1 has discounts disabled (owner decision).
  -- 'none' is a placeholder marker, not a discount rule. Open question for the owner: the real entry vocabulary.
  ARRAY['none']::text[],
  ARRAY[pg_temp.bp_uuid(16, 1), pg_temp.bp_uuid(16, 2)]::uuid[],
  jsonb_build_array(
    jsonb_build_object('fee_structure_id', pg_temp.bp_uuid(16, 1), 'name', 'Synthetic Tuition',
                       'category', 'tuition', 'amount', '30000.00', 'billing_frequency', 'annual'),
    jsonb_build_object('fee_structure_id', pg_temp.bp_uuid(16, 2), 'name', 'Synthetic Activity Levy',
                       'category', 'admin', 'amount', '1500.00', 'billing_frequency', 'annual')),
  pg_temp.bp_uuid(13, 4), pg_temp.bp_uuid(13, 4), pg_temp.bp_uuid(13, 5), timestamptz '2026-11-01 00:00:00+00'
)
ON CONFLICT (id) DO NOTHING;

-- 9. The role grants. The operator is a global grant (no tenant, no organization). Labels follow the backend's
--    role gates: draft-edit is admin/finance/bursar, publish is admin/bursar. Preparer and approver are separate
--    accounts, so the approver is never the preparer.
INSERT INTO public.user_roles (id, user_id, tenant_id, organization_id, role)
SELECT pg_temp.bp_uuid(14, a.n), pg_temp.bp_uuid(13, a.n),
       CASE WHEN a.n = 1 THEN NULL ELSE pg_temp.bp_uuid(1, 1) END,
       CASE WHEN a.n = 1 THEN NULL ELSE pg_temp.bp_uuid(2, 1) END,
       a.role_label
FROM bp_accounts a
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, tenant_id = EXCLUDED.tenant_id,
  organization_id = EXCLUDED.organization_id, updated_at = now();

-- PROVISIONAL (CTO ruling 2026-12-23, ledger BM-092; the owner confirms before main): one school-defined
-- structure for a school leaf, naming no national curriculum, so a school can publish its own levels and
-- subjects. seed.sh sets the variable only for a development or test backend (feature 24 VR-2). A rerun
-- leaves an existing row as it is.
\if :{?seed_provisional_variant}
INSERT INTO public.institution_schema_variants
  (id, kind, code, name, version, institution_types, status, admitted_by_decision)
VALUES (
  pg_temp.bp_uuid(22, 1), 'curriculum', 'SCHOOL-DEFINED', 'School-defined structure', '1', ARRAY['school'],
  'admitted', 'CTO provisional decision 2026-12-23, ledger BM-092, owner confirms before main'
)
ON CONFLICT (kind, code, version) DO NOTHING;
\endif

-- 10. Closing checks. Any mismatch raises and the whole transaction rolls back.
DO $checks$
DECLARE
  t uuid := pg_temp.bp_uuid(1, 1);
  got integer;
BEGIN
  SELECT count(*) INTO got FROM public.tenants WHERE id = t AND status = 'active';
  IF got <> 1 THEN RAISE EXCEPTION 'seed check: tenant % not active (%)', t, got; END IF;
  SELECT count(*) INTO got FROM public.schools WHERE tenant_id = t;
  IF got <> 1 THEN RAISE EXCEPTION 'seed check: schools=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.tenant_subscription ts JOIN public.plan_catalog p ON p.id = ts.plan_id
   WHERE ts.tenant_id = t AND ts.status = 'active' AND p.monthly_price_cents = 0 AND ts.current_period_end > now();
  IF got <> 1 THEN RAISE EXCEPTION 'seed check: active zero-cost subscription=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.commercial_offers o
   WHERE o.tenant_id = t AND o.state = 'approved' AND o.cohort IS NULL AND o.price_amount = 0
     AND o.country_code = 'KE' AND o.currency = 'KES' AND o.valid_from <= now() AND o.valid_to > now()
     AND o.entitlement_ends_at > now();
  IF got <> 1 THEN RAISE EXCEPTION 'seed check: live approved no-charge offers=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.academic_years WHERE tenant_id = t;
  IF got <> 1 THEN RAISE EXCEPTION 'seed check: academic_years=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.classes WHERE tenant_id = t;
  IF got <> 3 THEN RAISE EXCEPTION 'seed check: classes=% want 3', got; END IF;
  SELECT count(*) INTO got FROM public.students WHERE tenant_id = t;
  IF got <> 63 THEN RAISE EXCEPTION 'seed check: students=% want 63', got; END IF;
  SELECT count(*) INTO got FROM public.student_enrollments WHERE tenant_id = t AND status = 'enrolled';
  IF got <> 60 THEN RAISE EXCEPTION 'seed check: enrolments=% want 60', got; END IF;
  SELECT count(*) INTO got FROM public.guardians WHERE tenant_id = t AND user_id IS NULL;
  IF got <> 60 THEN RAISE EXCEPTION 'seed check: guardian records=% want 60', got; END IF;
  SELECT count(*) INTO got FROM public.fee_policy_versions WHERE tenant_id = t AND status = 'published';
  IF got <> 1 THEN RAISE EXCEPTION 'seed check: published fee versions=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.terms WHERE tenant_id = t;
  IF got <> 1 THEN RAISE EXCEPTION 'seed check: terms=% want 1', got; END IF;
  SELECT count(*) INTO got FROM public.subjects WHERE tenant_id = t;
  IF got <> 3 THEN RAISE EXCEPTION 'seed check: subjects=% want 3', got; END IF;
  SELECT count(*) INTO got FROM public.class_subjects WHERE tenant_id = t;
  IF got <> 9 THEN RAISE EXCEPTION 'seed check: class_subjects=% want 9', got; END IF;
  SELECT count(*) INTO got FROM public.assessments WHERE tenant_id = t AND status = 'draft' AND is_published = false;
  IF got <> 18 THEN RAISE EXCEPTION 'seed check: draft assessments=% want 18', got; END IF;
  SELECT count(*) INTO got FROM public.user_roles r JOIN bp_accounts a ON r.user_id = pg_temp.bp_uuid(13, a.n)
   WHERE r.role = a.role_label;
  IF got <> 5 THEN RAISE EXCEPTION 'seed check: role grants=% want 5', got; END IF;
  SELECT count(*) INTO got FROM public.profiles p JOIN bp_accounts a ON p.id = pg_temp.bp_uuid(13, a.n)
   WHERE p.status = 'active' AND p.must_change_password = false;
  IF got <> 5 THEN RAISE EXCEPTION 'seed check: active profiles=% want 5', got; END IF;
  SELECT count(*) INTO got FROM auth.users u JOIN bp_accounts a ON u.id = pg_temp.bp_uuid(13, a.n)
   WHERE u.encrypted_password IS NOT NULL AND u.email_confirmed_at IS NOT NULL;
  IF got <> 5 THEN RAISE EXCEPTION 'seed check: confirmed sign-in users=% want 5', got; END IF;
END
$checks$;

COMMIT;
