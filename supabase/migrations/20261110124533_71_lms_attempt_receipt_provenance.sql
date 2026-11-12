-- BPB-LMS-QUIZ-MODEL FR-007 / US-71.5: exact learner, quiz version, start,
-- deadline and monotonic provenance on the authoritative attempt receipt.
--
-- lms_attempt_receipts was created by 20261110180500_71_lms_quiz_model.sql and
-- has had no writer until the attempt lifecycle primitive
-- (backend/src/assessments/lms-quiz-attempt-lifecycle.helper.ts), so the table
-- is empty and the provenance columns can be NOT NULL without a backfill.
-- RLS, the deny-direct policy and the append-only / no-truncate guards from the
-- original migration stay in force; this migration only adds columns, checks
-- and a scoped foreign key.

ALTER TABLE public.lms_attempt_receipts
  ADD COLUMN IF NOT EXISTS student_id                   uuid NOT NULL,
  ADD COLUMN IF NOT EXISTS quiz_version_id              uuid NOT NULL,
  ADD COLUMN IF NOT EXISTS learner_relationship_version integer NOT NULL,
  ADD COLUMN IF NOT EXISTS started_at                   timestamptz NOT NULL,
  ADD COLUMN IF NOT EXISTS deadline_at                  timestamptz NOT NULL,
  ADD COLUMN IF NOT EXISTS monotonic_start_ms           bigint NOT NULL,
  ADD COLUMN IF NOT EXISTS monotonic_final_ms           bigint NOT NULL,
  ADD COLUMN IF NOT EXISTS transition_version_no        integer NOT NULL;

ALTER TABLE public.lms_attempt_receipts
  DROP CONSTRAINT IF EXISTS lms_attempt_receipts_final_status_check;
ALTER TABLE public.lms_attempt_receipts
  ADD CONSTRAINT lms_attempt_receipts_final_status_check CHECK (final_status IN
    ('SUBMITTED', 'AUTO_SUBMITTED', 'EXPIRED', 'ABANDONED', 'INVALIDATED'));

ALTER TABLE public.lms_attempt_receipts
  DROP CONSTRAINT IF EXISTS lms_attempt_receipts_provenance_check;
ALTER TABLE public.lms_attempt_receipts
  ADD CONSTRAINT lms_attempt_receipts_provenance_check CHECK (
    deadline_at > started_at
    AND monotonic_start_ms >= 0
    AND monotonic_final_ms >= monotonic_start_ms
    AND learner_relationship_version >= 1
    AND transition_version_no >= 2
    AND btrim(source) <> ''
  );

ALTER TABLE public.lms_attempt_receipts
  DROP CONSTRAINT IF EXISTS lms_attempt_receipts_version_fk;
ALTER TABLE public.lms_attempt_receipts
  ADD CONSTRAINT lms_attempt_receipts_version_fk FOREIGN KEY (tenant_id, organization_id, quiz_version_id)
    REFERENCES public.lms_quiz_versions (tenant_id, organization_id, id) ON DELETE RESTRICT;

ALTER TABLE public.lms_attempt_receipts
  DROP CONSTRAINT IF EXISTS lms_attempt_receipts_student_fk;
ALTER TABLE public.lms_attempt_receipts
  ADD CONSTRAINT lms_attempt_receipts_student_fk FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT;

ALTER TABLE public.lms_attempt_receipts ENABLE ROW LEVEL SECURITY;
