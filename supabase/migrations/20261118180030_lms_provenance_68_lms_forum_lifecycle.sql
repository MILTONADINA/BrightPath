-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124357_68_lms_forum_lifecycle.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_forum_transitions ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_forum_transitions_bump_version_no ON public.lms_forum_transitions;
CREATE TRIGGER lms_forum_transitions_bump_version_no BEFORE UPDATE ON public.lms_forum_transitions
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

