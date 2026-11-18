-- FR-004 (feature 66, BP-BLUEPRINT-0628-001) LMS version provenance for the
-- aggregates created by 20261110124428_67_lms_discussion_unlocking.sql.
-- Every admitted LMS aggregate carries a row version (version_no) and the operation
-- that wrote it (operation_id). Only the missing half is added per table.
-- Backfill is deterministic: existing rows take version_no = 1 and
-- operation_id = 'lms.provenance.backfill'; the operation default is then dropped
-- so every new write must name its operation. ADD COLUMN ... DEFAULT does not fire
-- row triggers, so append-only guards are not tripped.
ALTER TABLE public.lms_completion_evidence ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_completion_evidence_bump_version_no ON public.lms_completion_evidence;
CREATE TRIGGER lms_completion_evidence_bump_version_no BEFORE UPDATE ON public.lms_completion_evidence
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_completion_evidence ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_completion_evidence ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_completion_evidence_operation_idx ON public.lms_completion_evidence (tenant_id, operation_id);

ALTER TABLE public.lms_discussion_corrections ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_discussion_corrections ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_discussion_corrections_operation_idx ON public.lms_discussion_corrections (tenant_id, operation_id);

ALTER TABLE public.lms_discussion_holds ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_discussion_holds_bump_version_no ON public.lms_discussion_holds;
CREATE TRIGGER lms_discussion_holds_bump_version_no BEFORE UPDATE ON public.lms_discussion_holds
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_discussion_holds ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_discussion_holds ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_discussion_holds_operation_idx ON public.lms_discussion_holds (tenant_id, operation_id);

ALTER TABLE public.lms_discussion_policy_versions ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_discussion_policy_versions ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_discussion_policy_versions_operation_idx ON public.lms_discussion_policy_versions (tenant_id, operation_id);

ALTER TABLE public.lms_discussion_retention_plan_items ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_discussion_retention_plan_items_bump_version_no ON public.lms_discussion_retention_plan_items;
CREATE TRIGGER lms_discussion_retention_plan_items_bump_version_no BEFORE UPDATE ON public.lms_discussion_retention_plan_items
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_discussion_retention_plan_items ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_discussion_retention_plan_items ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_discussion_retention_plan_items_operation_idx ON public.lms_discussion_retention_plan_items (tenant_id, operation_id);

ALTER TABLE public.lms_discussion_retention_plans ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_discussion_retention_plans_bump_version_no ON public.lms_discussion_retention_plans;
CREATE TRIGGER lms_discussion_retention_plans_bump_version_no BEFORE UPDATE ON public.lms_discussion_retention_plans
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_discussion_retention_plans ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_discussion_retention_plans ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_discussion_retention_plans_operation_idx ON public.lms_discussion_retention_plans (tenant_id, operation_id);

ALTER TABLE public.lms_discussion_transitions ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_discussion_transitions_bump_version_no ON public.lms_discussion_transitions;
CREATE TRIGGER lms_discussion_transitions_bump_version_no BEFORE UPDATE ON public.lms_discussion_transitions
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_retention_outcomes ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_retention_outcomes_bump_version_no ON public.lms_retention_outcomes;
CREATE TRIGGER lms_retention_outcomes_bump_version_no BEFORE UPDATE ON public.lms_retention_outcomes
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

ALTER TABLE public.lms_safeguarding_evidence ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_safeguarding_evidence_bump_version_no ON public.lms_safeguarding_evidence;
CREATE TRIGGER lms_safeguarding_evidence_bump_version_no BEFORE UPDATE ON public.lms_safeguarding_evidence
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();
ALTER TABLE public.lms_safeguarding_evidence ADD COLUMN IF NOT EXISTS operation_id text NOT NULL DEFAULT 'lms.provenance.backfill' CHECK (btrim(operation_id) <> '');
ALTER TABLE public.lms_safeguarding_evidence ALTER COLUMN operation_id DROP DEFAULT;
CREATE INDEX IF NOT EXISTS lms_safeguarding_evidence_operation_idx ON public.lms_safeguarding_evidence (tenant_id, operation_id);

ALTER TABLE public.lms_unlock_overrides ADD COLUMN IF NOT EXISTS version_no integer NOT NULL DEFAULT 1 CHECK (version_no >= 1);
DROP TRIGGER IF EXISTS lms_unlock_overrides_bump_version_no ON public.lms_unlock_overrides;
CREATE TRIGGER lms_unlock_overrides_bump_version_no BEFORE UPDATE ON public.lms_unlock_overrides
  FOR EACH ROW EXECUTE FUNCTION public.lms_bump_version_no();

