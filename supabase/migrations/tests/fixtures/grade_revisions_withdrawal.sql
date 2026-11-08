-- Migration test: 20261107120000_grade_revisions_append_only.sql
-- (BP-GRADE-CORRECT-001, BP-GRADE-WITHDRAW-001, OWNER-ACADEMIC-001 defaults).
--
-- Replay against a database where the migration chain has run and the referenced
-- tables (tenants, users, grades) exist. Every assertion is a block that FAILS the
-- script (ON_ERROR_STOP) when the forbidden write is accepted. Executed by the PGlite
-- runner supabase/migrations/tests/grade_revisions_withdrawal_assertions.test.mjs
-- (wired into scripts/run-migration-regression-gate.sh). It can also run under psql:
--   psql -v ON_ERROR_STOP=1 -f supabase/migrations/tests/fixtures/grade_revisions_withdrawal.sql
-- The whole script runs in one transaction and rolls back.
BEGIN;

INSERT INTO public.tenants (id) VALUES ('11111111-1111-4111-8111-111111111111');
INSERT INTO public.users (id) VALUES
  ('22222222-2222-4222-8222-222222222222'),
  ('33333333-3333-4333-8333-333333333333');

INSERT INTO public.grades (id, tenant_id, marks_obtained, max_marks, letter_grade, remarks,
                           verified_by, verified_at, deleted_at, updated_at)
VALUES ('44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111',
        70, 100, 'B', NULL, '33333333-3333-4333-8333-333333333333', now(), NULL, now());

-- 1. A correction request is recorded PENDING by the requester.
INSERT INTO public.grade_revisions (id, tenant_id, grade_id, action, prior_marks_obtained,
  prior_max_marks, prior_letter_grade, new_marks_obtained, new_max_marks, new_letter_grade,
  reason, client_key, requested_by)
VALUES ('55555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111',
  '44444444-4444-4444-8444-444444444444', 'CORRECT', 70, 100, 'B', 80, 100, 'A',
  'transcription error', '66666666-6666-4666-8666-666666666666',
  '22222222-2222-4222-8222-222222222222');

-- 2. Self-approval is refused by the schema (requester cannot decide own revision).
DO $$ BEGIN
  BEGIN
    UPDATE public.grade_revisions SET status = 'APPROVED', decided_by = requested_by,
      decided_at = now() WHERE id = '55555555-5555-4555-8555-555555555555';
    RAISE EXCEPTION 'ASSERTION FAILED: self-approval was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

-- 3. A second open revision for the same grade is refused (one PENDING per grade).
DO $$ BEGIN
  BEGIN
    INSERT INTO public.grade_revisions (tenant_id, grade_id, action, prior_marks_obtained,
      prior_max_marks, reason, client_key, requested_by)
    VALUES ('11111111-1111-4111-8111-111111111111', '44444444-4444-4444-8444-444444444444',
      'WITHDRAW', 70, 100, 'duplicate', '77777777-7777-4777-8777-777777777777',
      '22222222-2222-4222-8222-222222222222');
    RAISE EXCEPTION 'ASSERTION FAILED: second pending revision was accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END $$;

-- 4. An approver other than the requester decides it; the decision is recorded once.
UPDATE public.grade_revisions SET status = 'APPROVED',
  decided_by = '33333333-3333-4333-8333-333333333333', decided_at = now()
WHERE id = '55555555-5555-4555-8555-555555555555';

-- 5. A decided revision is final.
DO $$ BEGIN
  BEGIN
    UPDATE public.grade_revisions SET status = 'REJECTED'
    WHERE id = '55555555-5555-4555-8555-555555555555';
    RAISE EXCEPTION 'ASSERTION FAILED: a decided revision was re-decided';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- 6. Revision rows are never deleted.
DO $$ BEGIN
  BEGIN
    DELETE FROM public.grade_revisions WHERE id = '55555555-5555-4555-8555-555555555555';
    RAISE EXCEPTION 'ASSERTION FAILED: a revision row was deleted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- 7. Revision content is immutable while PENDING (only the decision may be recorded).
INSERT INTO public.grade_revisions (id, tenant_id, grade_id, action, prior_marks_obtained,
  prior_max_marks, reason, client_key, requested_by)
VALUES ('88888888-8888-4888-8888-888888888888', '11111111-1111-4111-8111-111111111111',
  '44444444-4444-4444-8444-444444444444', 'WITHDRAW', 70, 100, 'wrong student',
  '99999999-9999-4999-8999-999999999999', '22222222-2222-4222-8222-222222222222');
DO $$ BEGIN
  BEGIN
    UPDATE public.grade_revisions SET reason = 'edited after request'
    WHERE id = '88888888-8888-4888-8888-888888888888';
    RAISE EXCEPTION 'ASSERTION FAILED: pending revision content was edited';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
-- Reject it so the grade's next steps are testable.
UPDATE public.grade_revisions SET status = 'REJECTED',
  decided_by = '33333333-3333-4333-8333-333333333333', decided_at = now()
WHERE id = '88888888-8888-4888-8888-888888888888';

-- 8. An approved WITHDRAW (as applied by the service) marks the grade withdrawn.
-- The grades_withdrawal_lock guard (20261108170000) needs an APPROVED WITHDRAW row
-- for this grade; the REJECTED one above does not count.
INSERT INTO public.grade_revisions (id, tenant_id, grade_id, action, prior_marks_obtained,
  prior_max_marks, reason, client_key, requested_by)
VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', '11111111-1111-4111-8111-111111111111',
  '44444444-4444-4444-8444-444444444444', 'WITHDRAW', 70, 100, 'wrong student',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc', '22222222-2222-4222-8222-222222222222');
UPDATE public.grade_revisions SET status = 'APPROVED',
  decided_by = '33333333-3333-4333-8333-333333333333', decided_at = now()
WHERE id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
UPDATE public.grades SET deleted_at = now(), withdrawn_at = now(), updated_at = now()
WHERE id = '44444444-4444-4444-8444-444444444444';

-- 9. A withdrawn grade cannot be restored by any write path (the trigger holds it).
DO $$ BEGIN
  BEGIN
    UPDATE public.grades SET deleted_at = NULL, withdrawn_at = NULL
    WHERE id = '44444444-4444-4444-8444-444444444444';
    RAISE EXCEPTION 'ASSERTION FAILED: a withdrawn grade was restored';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- 10. A withdrawn grade's values cannot be changed in place.
DO $$ BEGIN
  BEGIN
    UPDATE public.grades SET marks_obtained = 99
    WHERE id = '44444444-4444-4444-8444-444444444444';
    RAISE EXCEPTION 'ASSERTION FAILED: a withdrawn grade value was changed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;

-- 11. Non-content housekeeping on a withdrawn grade is still allowed (updated_at).
UPDATE public.grades SET updated_at = now()
WHERE id = '44444444-4444-4444-8444-444444444444';

-- 12. A GDPR-style tombstone (deleted_at set, withdrawn_at NULL) stays restorable
--     exactly as before this migration.
INSERT INTO public.grades (id, tenant_id, marks_obtained, max_marks, letter_grade,
                           verified_by, verified_at, deleted_at, updated_at)
VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111',
        50, 100, 'D', '33333333-3333-4333-8333-333333333333', now(), now(), now());
UPDATE public.grades SET deleted_at = NULL
WHERE id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

DO $$ BEGIN RAISE NOTICE 'grade_revisions_withdrawal: all assertions passed'; END $$;

ROLLBACK;
