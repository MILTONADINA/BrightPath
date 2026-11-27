-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124422_70_lms_quiz_journey.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_attempt_authorizations ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_attempt_authorizations_bump_version_no ON public.lms_attempt_authorizations;
CREATE TRIGGER lms_attempt_authorizations_bump_version_no BEFORE UPDATE ON public.lms_attempt_authorizations
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_attempt_extensions ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_attempt_extensions_bump_version_no ON public.lms_attempt_extensions;
CREATE TRIGGER lms_attempt_extensions_bump_version_no BEFORE UPDATE ON public.lms_attempt_extensions
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_attempt_reconciliations ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_attempt_reconciliations_bump_version_no ON public.lms_attempt_reconciliations;
CREATE TRIGGER lms_attempt_reconciliations_bump_version_no BEFORE UPDATE ON public.lms_attempt_reconciliations
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_quiz_cohort_members ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_quiz_cohort_members_bump_version_no ON public.lms_quiz_cohort_members;
CREATE TRIGGER lms_quiz_cohort_members_bump_version_no BEFORE UPDATE ON public.lms_quiz_cohort_members
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_quiz_cohort_members ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_quiz_cohort_members ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_quiz_cohort_members_operation_idx ON public.lms_quiz_cohort_members (tenant_id, operation_id);

