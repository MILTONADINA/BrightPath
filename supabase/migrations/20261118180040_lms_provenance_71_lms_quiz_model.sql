-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124359_71_lms_quiz_model.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_answer_entries ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_answer_entries_bump_version_no ON public.lms_answer_entries;
CREATE TRIGGER lms_answer_entries_bump_version_no BEFORE UPDATE ON public.lms_answer_entries
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_attempt_receipts ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_attempt_receipts_bump_version_no ON public.lms_attempt_receipts;
CREATE TRIGGER lms_attempt_receipts_bump_version_no BEFORE UPDATE ON public.lms_attempt_receipts
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_attempt_receipts ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_attempt_receipts ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_attempt_receipts_operation_idx ON public.lms_attempt_receipts (tenant_id, operation_id);

ALTER TABLE public.lms_attempt_transitions ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_attempt_transitions ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_attempt_transitions_operation_idx ON public.lms_attempt_transitions (tenant_id, operation_id);

ALTER TABLE public.lms_question_explanations ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_question_explanations_bump_version_no ON public.lms_question_explanations;
CREATE TRIGGER lms_question_explanations_bump_version_no BEFORE UPDATE ON public.lms_question_explanations
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_quiz_audit_events ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_quiz_audit_events_bump_version_no ON public.lms_quiz_audit_events;
CREATE TRIGGER lms_quiz_audit_events_bump_version_no BEFORE UPDATE ON public.lms_quiz_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_quiz_audit_events ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_quiz_audit_events ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_quiz_audit_events_operation_idx ON public.lms_quiz_audit_events (tenant_id, operation_id);

