-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124403_68_lms_forum_topics_replies.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_contribution_transitions ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_contribution_transitions_bump_version_no ON public.lms_contribution_transitions;
CREATE TRIGGER lms_contribution_transitions_bump_version_no BEFORE UPDATE ON public.lms_contribution_transitions
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_replies ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_replies_bump_version_no ON public.lms_replies;
CREATE TRIGGER lms_replies_bump_version_no BEFORE UPDATE ON public.lms_replies
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_reply_versions ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_reply_versions ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_reply_versions_operation_idx ON public.lms_reply_versions (tenant_id, operation_id);

ALTER TABLE public.lms_safeguarding_evidence_refs ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_safeguarding_evidence_refs_bump_version_no ON public.lms_safeguarding_evidence_refs;
CREATE TRIGGER lms_safeguarding_evidence_refs_bump_version_no BEFORE UPDATE ON public.lms_safeguarding_evidence_refs
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_safeguarding_evidence_refs ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_safeguarding_evidence_refs ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_safeguarding_evidence_refs_operation_idx ON public.lms_safeguarding_evidence_refs (tenant_id, operation_id);

ALTER TABLE public.lms_topic_counters ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_topic_counters_bump_version_no ON public.lms_topic_counters;
CREATE TRIGGER lms_topic_counters_bump_version_no BEFORE UPDATE ON public.lms_topic_counters
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_topic_counters ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_topic_counters ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_topic_counters_operation_idx ON public.lms_topic_counters (tenant_id, operation_id);

ALTER TABLE public.lms_topic_versions ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_topic_versions ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_topic_versions_operation_idx ON public.lms_topic_versions (tenant_id, operation_id);

ALTER TABLE public.lms_topic_view_marks ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_topic_view_marks_bump_version_no ON public.lms_topic_view_marks;
CREATE TRIGGER lms_topic_view_marks_bump_version_no BEFORE UPDATE ON public.lms_topic_view_marks
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_topic_view_marks ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_topic_view_marks ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_topic_view_marks_operation_idx ON public.lms_topic_view_marks (tenant_id, operation_id);

ALTER TABLE public.lms_topics ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_topics_bump_version_no ON public.lms_topics;
CREATE TRIGGER lms_topics_bump_version_no BEFORE UPDATE ON public.lms_topics
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

