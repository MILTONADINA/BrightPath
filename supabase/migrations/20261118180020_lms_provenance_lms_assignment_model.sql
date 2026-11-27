-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124338_lms_assignment_model.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_assignment_attempts ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_assignment_attempts_bump_version_no ON public.lms_assignment_attempts;
CREATE TRIGGER lms_assignment_attempts_bump_version_no BEFORE UPDATE ON public.lms_assignment_attempts
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_assignment_policy_versions ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_assignment_policy_versions ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_assignment_policy_versions_operation_idx ON public.lms_assignment_policy_versions (tenant_id, operation_id);

ALTER TABLE public.lms_assignment_transitions ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_assignment_transitions_bump_version_no ON public.lms_assignment_transitions;
CREATE TRIGGER lms_assignment_transitions_bump_version_no BEFORE UPDATE ON public.lms_assignment_transitions
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_lateness_consequences ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_lateness_consequences_bump_version_no ON public.lms_lateness_consequences;
CREATE TRIGGER lms_lateness_consequences_bump_version_no BEFORE UPDATE ON public.lms_lateness_consequences
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_lateness_facts ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_lateness_facts_bump_version_no ON public.lms_lateness_facts;
CREATE TRIGGER lms_lateness_facts_bump_version_no BEFORE UPDATE ON public.lms_lateness_facts
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_lateness_facts ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_lateness_facts ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_lateness_facts_operation_idx ON public.lms_lateness_facts (tenant_id, operation_id);

ALTER TABLE public.lms_submission_receipts ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_submission_receipts_bump_version_no ON public.lms_submission_receipts;
CREATE TRIGGER lms_submission_receipts_bump_version_no BEFORE UPDATE ON public.lms_submission_receipts
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_submission_receipts ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_submission_receipts ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_submission_receipts_operation_idx ON public.lms_submission_receipts (tenant_id, operation_id);

