-- BrightPath self-host P7 journey fixtures (full-admissions-academics, full-school-ops-a, full-communication).
-- Run by seed/e2e-principals-p7.mjs through psql with ON_ERROR_STOP=1, AFTER seed.sh and seed/e2e-principals.sql
-- (it reuses their tenant, school, teacher and guardian account). Synthetic data only; no password, secret or
-- credential is written here and no auth state is touched. Every statement is idempotent (fixed ids, ON CONFLICT
-- DO NOTHING: a journey that consumes a row, e.g. retracts the message or reviews the application, keeps the
-- consumed state on a rerun, it is never reset). Every row carries the tenant id and, where the table has one, the
-- school (organization) id. Ids continue the seed's scheme with kinds 37-44 (36 is the guardian record).
--   kind 37 admission application, 38 dormitory, 39 conversation (n = 1) and its message (n = 2).
--   kind 40 conduct (full-school-ops-b-conduct.ts): incident 1, allegation 2, measure 4, hearing 6; 3/5 are intents.
--   kind 41 library (full-school-ops-b-library.ts): title 1, copy 2, its registration custody fact 3.
--   kind 42 transport (full-school-ops-b-transport.ts): route 1, stops 2-3, vehicle 10, trip 20, custody authority
--        30 (intent 31) for the learner WITH consent on record.
--   kind 43 asset (full-school-ops-b-assets.ts): category 1, asset 2.
--   kind 44 stock (full-school-ops-b-assets.ts): store item 1, its opening receipt movement 2 (intent 3).
--   kind 45 single-learner onboarding (list-a-people.ts, BP-LEARNER-ONBOARD-001): the synthetic enrolment
--        prerequisite policy 1, the fallback calendar version 2 (only when the school has no published one) and
--        the published class 3 (cohort key 4) the onboarding screen offers.
-- Learners are seed.sh's enrolled learners of class C that no other journey names: 55 (conduct), 56 (transport, with a
-- guardian custody authority), 57 (transport, none), 58 (library borrower). No grant, role, capability or purpose
-- grant is written here: who may open these screens is the product's decision (docs/release/P7_ROUTE_ACCESS_FINDINGS.md).
-- No HR row is written: every HR feature is outside FIRST_SCHOOL_PORTAL_V1, and E2E_HR_FEATURES_ADMITTED stays unset.
BEGIN;

CREATE OR REPLACE FUNCTION pg_temp.bp_uuid(kind integer, n integer)
RETURNS uuid
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ('5e1f' || lpad(to_hex(kind), 4, '0') || '-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid
$$;

DO $pre$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = pg_temp.bp_uuid(2, 1))
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = pg_temp.bp_uuid(13, 3))
     OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = pg_temp.bp_uuid(13, 8)) THEN
    RAISE EXCEPTION 'p7 fixtures: run seed.sh and seed/e2e-principals.sql first (school, teacher or guardian missing)';
  END IF;
  -- The school operations fixtures reuse seed.sh rows: the administrator's legacy users row (the reporter and
  -- creator), the teacher's staff record (the asset recipient), learners 55-58 of the school and learner 56's
  -- guardian record. A missing one aborts the run instead of writing a fixture with a dangling reference.
  IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = pg_temp.bp_uuid(13, 2) AND tenant_id = pg_temp.bp_uuid(1, 1))
     OR NOT EXISTS (SELECT 1 FROM public.staff WHERE id = pg_temp.bp_uuid(15, 3) AND tenant_id = pg_temp.bp_uuid(1, 1)
                      AND organization_id = pg_temp.bp_uuid(2, 1))
     OR (SELECT count(*) FROM public.students WHERE tenant_id = pg_temp.bp_uuid(1, 1)
          AND organization_id = pg_temp.bp_uuid(2, 1) AND deleted_at IS NULL
          AND id IN (pg_temp.bp_uuid(7, 55), pg_temp.bp_uuid(7, 56), pg_temp.bp_uuid(7, 57), pg_temp.bp_uuid(7, 58))) <> 4
     OR NOT EXISTS (SELECT 1 FROM public.student_guardians WHERE tenant_id = pg_temp.bp_uuid(1, 1)
                      AND student_id = pg_temp.bp_uuid(7, 56) AND guardian_id = pg_temp.bp_uuid(9, 56)) THEN
    RAISE EXCEPTION 'p7 fixtures: seed.sh rows missing (administrator, teacher staff record, learners 55-58 or guardian 56)';
  END IF;
END
$pre$;

-- BP-ADMISSION-REVIEW: ONE SUBMITTED application of leaf school A. The row is only id, scope, state and version
-- (the applicant surface that fills it in is a later profile); review and decision need OWNER-GRANT-001.
INSERT INTO public.admission_applications (id, tenant_id, organization_id, state, version)
VALUES (pg_temp.bp_uuid(37, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'SUBMITTED', 1)
ON CONFLICT (id) DO NOTHING;

-- Feature 06 FR-001/FR-009: one dormitory of leaf school A for the dashboard read (no warden, no occupancy: the
-- dashboard counts and statuses only, and no bed, student or welfare row is invented here).
INSERT INTO public.dormitories (id, tenant_id, organization_id, name, code, capacity, current_occupancy, is_active)
VALUES (pg_temp.bp_uuid(38, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1),
        'Synthetic Dormitory A', 'SYN-DORM-A', 20, 0, true)
ON CONFLICT (id) DO NOTHING;

-- Feature 15 US-15.5: a direct conversation between the seeded teacher and the TEST-DATA guardian account, with ONE
-- teacher-authored message the teacher's edit-history / retract journey names. Two participants, tenant scoped.
INSERT INTO public.conversations (id, tenant_id, title, type, created_by, last_message_at, metadata)
VALUES (pg_temp.bp_uuid(39, 1), pg_temp.bp_uuid(1, 1), 'Synthetic teacher-guardian conversation', 'direct',
        pg_temp.bp_uuid(13, 3), now(), '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.conversation_participants (id, tenant_id, conversation_id, user_id, role)
VALUES (pg_temp.bp_uuid(39, 3), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(39, 1), pg_temp.bp_uuid(13, 3), 'member'),
       (pg_temp.bp_uuid(39, 4), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(39, 1), pg_temp.bp_uuid(13, 8), 'member')
ON CONFLICT (conversation_id, user_id) DO NOTHING;

INSERT INTO public.conversation_messages (id, tenant_id, conversation_id, sender_id, content, message_type)
VALUES (pg_temp.bp_uuid(39, 2), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(39, 1), pg_temp.bp_uuid(13, 3),
        'Synthetic staging message from the teacher.', 'text')
ON CONFLICT (id) DO NOTHING;

-- Feature 60 conduct (BP-BLUEPRINT-0734/0735/0741/0743): ONE behaviour incident (the case) of learner 55 with its
-- intake allegation (an allegation, never a finding), one active protective measure with an independent review
-- time, and one non-final hearing of the case with no receipt, dated the day the seed first runs. The reporter,
-- safety authority and creator are seed.sh's school administrator (13, 2); request digests are sha256 over a fixed
-- synthetic label, so a rerun computes the same row. The hearing journeys CONSUME the hearing (they record
-- receipts): the fixture export names it only while it still has no receipt and its day is today or later.
INSERT INTO public.behavior_incidents (id, tenant_id, student_id, incident_type, severity, incident_date, location,
                                       description, reported_by, status)
VALUES (pg_temp.bp_uuid(40, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(7, 55), 'peer_conflict', 'minor',
        current_date, 'Synthetic corridor', 'Synthetic staging incident for the conduct journeys.',
        pg_temp.bp_uuid(13, 2), 'reported')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.conduct_allegations (id, tenant_id, organization_id, student_id, behavior_incident_id, intent_id,
                                        request_digest, learner_status, narrative, reporter_user_id,
                                        reporter_contact_permitted, occurred_at_instant, reported_at_instant,
                                        school_time_zone, vocabulary_version, policy_version, triage_status,
                                        created_by)
VALUES (pg_temp.bp_uuid(40, 2), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(7, 55),
        pg_temp.bp_uuid(40, 1), pg_temp.bp_uuid(40, 3),
        encode(sha256(convert_to('synthetic-p7-conduct-allegation', 'UTF8')), 'hex'), 'allegation',
        'Synthetic allegation narrative for the staging conduct journeys.', pg_temp.bp_uuid(13, 2), false,
        now() - interval '1 hour', now(), 'Africa/Nairobi', 'synthetic-v1', 'synthetic-v1', 'screened',
        pg_temp.bp_uuid(13, 2))
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.conduct_protective_measures (id, tenant_id, organization_id, student_id, behavior_incident_id,
                                                intent_id, request_digest, action, safety_authority_id, reason_code,
                                                created_at, review_by, expires_at, created_by)
VALUES (pg_temp.bp_uuid(40, 4), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(7, 55),
        pg_temp.bp_uuid(40, 1), pg_temp.bp_uuid(40, 5),
        encode(sha256(convert_to('synthetic-p7-conduct-measure', 'UTF8')), 'hex'), 'monitoring',
        pg_temp.bp_uuid(13, 2), 'synthetic_seed', now(), now() + interval '7 days', now() + interval '30 days',
        pg_temp.bp_uuid(13, 2))
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.disciplinary_hearings (id, tenant_id, incident_id, hearing_date, venue, panel_members, decision,
                                          is_final)
VALUES (pg_temp.bp_uuid(40, 6), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(40, 1), current_date, 'Synthetic room',
        '[]'::jsonb, 'pending', false)
ON CONFLICT (id) DO NOTHING;

-- Feature 23 library (BP-LIBRARY-CATALOGUE/LOAN/RETURN-001): ONE title with ONE available copy and its
-- registration custody fact (version 1). The borrower is learner 58 (a student reference of the same school).
-- The desk journey checks the copy out and returns it, so the copy is available again after a complete run.
INSERT INTO public.library_titles (id, tenant_id, organization_id, title, author, category, language, is_active)
VALUES (pg_temp.bp_uuid(41, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'Synthetic Staging Reader',
        'Synthetic Author', 'Fiction', 'en', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.library_copies (id, tenant_id, organization_id, title_id, copy_identifier, condition, status,
                                   custody_version)
VALUES (pg_temp.bp_uuid(41, 2), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(41, 1),
        'SYN-LIB-0001', 'good', 'available', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.library_copy_custody (id, tenant_id, copy_id, version, event, condition, recorded_by)
VALUES (pg_temp.bp_uuid(41, 3), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(41, 2), 1, 'registered', 'good',
        pg_temp.bp_uuid(13, 2))
ON CONFLICT (id) DO NOTHING;

-- Feature 38 transport (BP-TRANSPORT-ROUTE-001 / BP-TRANSPORT-ASSIGN-001): ONE route with two draft stops and no
-- published version, ONE vehicle (capacity 30) and ONE trip on that route with every seat free, and a current
-- guardian custody authority for learner 56 (recipient = its seed.sh guardian record (9, 56)); learner 57 has none.
INSERT INTO public.transport_routes (id, tenant_id, organization_id, route_name, route_code, description, capacity,
                                     is_active)
VALUES (pg_temp.bp_uuid(42, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'Synthetic Draft Route',
        'SYN-RT-01', 'Synthetic staging route with an unpublished draft.', 30, true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.route_stops (id, tenant_id, route_id, stop_name, stop_order, pickup_time, dropoff_time)
VALUES (pg_temp.bp_uuid(42, 2), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(42, 1), 'Synthetic Stop One', 1,
        '06:45', '16:30'),
       (pg_temp.bp_uuid(42, 3), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(42, 1), 'Synthetic Stop Two', 2,
        '07:05', '16:10')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.transport_vehicles (id, tenant_id, organization_id, vehicle_registration, vehicle_type, capacity)
VALUES (pg_temp.bp_uuid(42, 10), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'SYN-BUS-001', 'bus', 30)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.transport_trips (id, tenant_id, organization_id, vehicle_id, route_id, trip_date, purpose, status)
VALUES (pg_temp.bp_uuid(42, 20), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(42, 10),
        pg_temp.bp_uuid(42, 1), current_date, 'Synthetic morning school run', 'scheduled')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.transport_handover_authorities (id, tenant_id, organization_id, student_id, recipient_ref,
                                                   valid_from, created_by, intent_id)
VALUES (pg_temp.bp_uuid(42, 30), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(7, 56),
        pg_temp.bp_uuid(9, 56)::text, now(), pg_temp.bp_uuid(13, 2), pg_temp.bp_uuid(42, 31))
ON CONFLICT (id) DO NOTHING;

-- Features 58/59 assets and stock (BP-BLUEPRINT-0755/0758/0761-001): ONE available asset (custody version 1) of one
-- category, and ONE store item whose ledger holds one opening receipt of 40. The recipient is seed.sh's teacher
-- staff record (15, 3); the counted quantity is exported as on-hand minus 3, so the count opens a variance.
INSERT INTO public.asset_categories (id, tenant_id, organization_id, category_name, description, is_active)
VALUES (pg_temp.bp_uuid(43, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'Synthetic Classroom Equipment',
        'Synthetic staging category.', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.assets (id, tenant_id, organization_id, asset_category_id, asset_name, asset_code, location,
                           condition, status, custody_version)
VALUES (pg_temp.bp_uuid(43, 2), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(43, 1),
        'Synthetic Projector', 'SYN-AST-0001', 'Synthetic store room', 'good', 'available', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.store_items (id, tenant_id, organization_id, name, sku, category, unit, is_active)
VALUES (pg_temp.bp_uuid(44, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), 'Synthetic Exercise Books',
        'SYN-STK-0001', 'Stationery', 'each', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.stock_movements (id, tenant_id, organization_id, item_id, intent_id, intent_digest,
                                    movement_type, bucket, quantity, unit, reason, created_by)
VALUES (pg_temp.bp_uuid(44, 2), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(44, 1),
        pg_temp.bp_uuid(44, 3), encode(sha256(convert_to('synthetic-p7-stock-receipt', 'UTF8')), 'hex'),
        'RECEIPT', 'ON_HAND', 40, 'each', 'Synthetic opening receipt for the staging stock count.',
        pg_temp.bp_uuid(13, 2))
ON CONFLICT (id) DO NOTHING;

-- BP-LEARNER-ONBOARD-001 (list-a-people.ts, single learner onboarding): the onboarding commit needs the school's
-- PUBLISHED enrolment prerequisite policy naming EXISTING_LEARNER_RECORD (learner-onboard.helper.ts) and a published
-- class (academic_cohort_versions) to enrol into. A real policy is a school decision (LB-07): this one is labelled
-- synthetic in its configuration and is written only when the school has no published policy at all, so a school's
-- own policy is never replaced. Insert guards admit only drafts for policies and calendars, so each is inserted as a
-- draft and then published (draft -> published is the one transition the version guards allow). The class uses the
-- school's currently published calendar version; only a school without one gets the synthetic version 2 (the list A
-- calendar journey later supersedes it, which leaves the class published, as a real term change would).
INSERT INTO public.enrolment_prerequisite_policy_versions (id, tenant_id, organization_id, version_no, status,
                                                          configuration)
SELECT pg_temp.bp_uuid(45, 1), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1),
       COALESCE((SELECT max(version_no) FROM public.enrolment_prerequisite_policy_versions
                  WHERE tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)), 0) + 1,
       'draft',
       jsonb_build_object('prerequisite_kinds', jsonb_build_array('EXISTING_LEARNER_RECORD'),
                          'synthetic_note', 'SYNTHETIC STAGING POLICY - not a school decision')
WHERE NOT EXISTS (SELECT 1 FROM public.enrolment_prerequisite_policy_versions
                   WHERE tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)
                     AND (status = 'published' OR id = pg_temp.bp_uuid(45, 1)));

UPDATE public.enrolment_prerequisite_policy_versions
   SET status = 'published', published_by = pg_temp.bp_uuid(13, 2), published_at = now()
 WHERE id = pg_temp.bp_uuid(45, 1) AND tenant_id = pg_temp.bp_uuid(1, 1) AND status = 'draft';

INSERT INTO public.academic_calendar_versions (id, tenant_id, organization_id, academic_year_id, version_no, status,
                                              created_by)
SELECT pg_temp.bp_uuid(45, 2), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(3, 1),
       COALESCE((SELECT max(version_no) FROM public.academic_calendar_versions
                  WHERE tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)
                    AND academic_year_id = pg_temp.bp_uuid(3, 1)), 0) + 1,
       'draft', pg_temp.bp_uuid(13, 2)
WHERE NOT EXISTS (SELECT 1 FROM public.academic_calendar_versions
                   WHERE tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)
                     AND (status = 'published' OR id = pg_temp.bp_uuid(45, 2)));

UPDATE public.academic_calendar_versions
   SET status = 'published', published_by = pg_temp.bp_uuid(13, 2), published_at = now()
 WHERE id = pg_temp.bp_uuid(45, 2) AND tenant_id = pg_temp.bp_uuid(1, 1) AND status = 'draft';

INSERT INTO public.academic_cohort_versions (id, tenant_id, organization_id, cohort_key, version_no,
                                            calendar_version_id, name, level_code, capacity, status, published_by)
SELECT pg_temp.bp_uuid(45, 3), pg_temp.bp_uuid(1, 1), pg_temp.bp_uuid(2, 1), pg_temp.bp_uuid(45, 4), 1, c.id,
       'Synthetic Onboarding Class', 'G7', 1500, 'published', pg_temp.bp_uuid(13, 2)
  FROM (SELECT id FROM public.academic_calendar_versions
         WHERE tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1) AND status = 'published'
         ORDER BY published_at DESC, id LIMIT 1) c
WHERE NOT EXISTS (SELECT 1 FROM public.academic_cohort_versions WHERE id = pg_temp.bp_uuid(45, 3));

-- Closing checks: every fixture exists under the synthetic tenant and school, and the message belongs to the teacher.
DO $post$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admission_applications
                  WHERE id = pg_temp.bp_uuid(37, 1) AND tenant_id = pg_temp.bp_uuid(1, 1)
                    AND organization_id = pg_temp.bp_uuid(2, 1))
     OR NOT EXISTS (SELECT 1 FROM public.dormitories
                     WHERE id = pg_temp.bp_uuid(38, 1) AND tenant_id = pg_temp.bp_uuid(1, 1)
                       AND organization_id = pg_temp.bp_uuid(2, 1))
     OR NOT EXISTS (SELECT 1 FROM public.conversation_messages
                     WHERE id = pg_temp.bp_uuid(39, 2) AND tenant_id = pg_temp.bp_uuid(1, 1)
                       AND sender_id = pg_temp.bp_uuid(13, 3))
     OR (SELECT count(*) FROM public.conversation_participants
          WHERE conversation_id = pg_temp.bp_uuid(39, 1) AND tenant_id = pg_temp.bp_uuid(1, 1)) < 2 THEN
    RAISE EXCEPTION 'p7 fixtures: a fixture row is missing after the upsert';
  END IF;
  -- School operations: each fixture is in the synthetic tenant and school (directly, or through its learner,
  -- incident, route or copy for the tables without a school column).
  IF NOT EXISTS (SELECT 1 FROM public.behavior_incidents i JOIN public.students st ON st.id = i.student_id
                  WHERE i.id = pg_temp.bp_uuid(40, 1) AND i.tenant_id = pg_temp.bp_uuid(1, 1)
                    AND st.tenant_id = pg_temp.bp_uuid(1, 1) AND st.organization_id = pg_temp.bp_uuid(2, 1))
     OR NOT EXISTS (SELECT 1 FROM public.conduct_allegations WHERE id = pg_temp.bp_uuid(40, 2)
                      AND tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)
                      AND behavior_incident_id = pg_temp.bp_uuid(40, 1))
     OR NOT EXISTS (SELECT 1 FROM public.conduct_protective_measures WHERE id = pg_temp.bp_uuid(40, 4)
                      AND tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)
                      AND behavior_incident_id = pg_temp.bp_uuid(40, 1))
     OR NOT EXISTS (SELECT 1 FROM public.disciplinary_hearings WHERE id = pg_temp.bp_uuid(40, 6)
                      AND tenant_id = pg_temp.bp_uuid(1, 1) AND incident_id = pg_temp.bp_uuid(40, 1))
     OR NOT EXISTS (SELECT 1 FROM public.library_copies c JOIN public.library_titles t ON t.id = c.title_id
                      WHERE c.id = pg_temp.bp_uuid(41, 2) AND c.tenant_id = pg_temp.bp_uuid(1, 1)
                        AND c.organization_id = pg_temp.bp_uuid(2, 1) AND t.tenant_id = pg_temp.bp_uuid(1, 1)
                        AND t.organization_id = pg_temp.bp_uuid(2, 1))
     OR (SELECT count(*) FROM public.route_stops WHERE route_id = pg_temp.bp_uuid(42, 1)
          AND tenant_id = pg_temp.bp_uuid(1, 1)) < 2
     OR NOT EXISTS (SELECT 1 FROM public.transport_trips WHERE id = pg_temp.bp_uuid(42, 20)
                      AND tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)
                      AND route_id = pg_temp.bp_uuid(42, 1))
     OR NOT EXISTS (SELECT 1 FROM public.transport_handover_authorities WHERE id = pg_temp.bp_uuid(42, 30)
                      AND tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)
                      AND student_id = pg_temp.bp_uuid(7, 56))
     OR EXISTS (SELECT 1 FROM public.transport_handover_authorities WHERE tenant_id = pg_temp.bp_uuid(1, 1)
                  AND student_id = pg_temp.bp_uuid(7, 57))
     OR NOT EXISTS (SELECT 1 FROM public.assets WHERE id = pg_temp.bp_uuid(43, 2)
                      AND tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1))
     OR NOT EXISTS (SELECT 1 FROM public.stock_movements WHERE id = pg_temp.bp_uuid(44, 2)
                      AND tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)
                      AND item_id = pg_temp.bp_uuid(44, 1)) THEN
    RAISE EXCEPTION 'p7 fixtures: a school operations fixture is missing or outside the synthetic school';
  END IF;
  -- Single-learner onboarding: one published policy and the class exist in the synthetic school.
  IF NOT EXISTS (SELECT 1 FROM public.enrolment_prerequisite_policy_versions WHERE tenant_id = pg_temp.bp_uuid(1, 1)
                  AND organization_id = pg_temp.bp_uuid(2, 1) AND status = 'published')
     OR NOT EXISTS (SELECT 1 FROM public.academic_cohort_versions WHERE id = pg_temp.bp_uuid(45, 3)
                      AND tenant_id = pg_temp.bp_uuid(1, 1) AND organization_id = pg_temp.bp_uuid(2, 1)) THEN
    RAISE EXCEPTION 'p7 fixtures: the onboarding policy or class is missing or outside the synthetic school';
  END IF;
END
$post$;

COMMIT;
