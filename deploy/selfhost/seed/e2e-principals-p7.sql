-- BrightPath self-host P7 journey fixtures (full-admissions-academics, full-school-ops-a, full-communication).
-- Run by seed/e2e-principals-p7.mjs through psql with ON_ERROR_STOP=1, AFTER seed.sh and seed/e2e-principals.sql
-- (it reuses their tenant, school, teacher and guardian account). Synthetic data only; no password, secret or
-- credential is written here and no auth state is touched. Every statement is idempotent (fixed ids, ON CONFLICT
-- DO NOTHING: a journey that consumes a row, e.g. retracts the message or reviews the application, keeps the
-- consumed state on a rerun, it is never reset). Every row carries the tenant id and, where the table has one, the
-- school (organization) id. Ids continue the seed's scheme with kinds 37-39 (36 is the guardian record).
--   kind 37 admission application, 38 dormitory, 39 conversation (n = 1) and its message (n = 2).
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
END
$post$;

COMMIT;
