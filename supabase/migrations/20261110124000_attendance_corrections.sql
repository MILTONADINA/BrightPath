-- BP-ATTENDANCE-CORRECT-001 (FR-010, US-31.3).
-- A correction appends one reasoned version of a committed learner mark. Version 1 is
-- the commit's own mark (attendance_commit_marks, never rewritten); corrections are
-- versions 2..n. Append-only: a correction is never updated, deleted or truncated.
BEGIN;

CREATE TABLE IF NOT EXISTS public.attendance_corrections (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  commit_id          uuid NOT NULL,
  session_id         uuid NOT NULL,
  learner_id         uuid NOT NULL,
  intent_id          uuid NOT NULL,
  version_no         integer NOT NULL CHECK (version_no >= 2),
  status             text NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'EXCUSED')),
  reason             text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  policy_version_id  uuid NOT NULL,
  corrected_by       uuid NOT NULL,
  corrected_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_corrections_mark_fk FOREIGN KEY (commit_id, learner_id)
    REFERENCES public.attendance_commit_marks (commit_id, learner_id) ON DELETE RESTRICT,
  CONSTRAINT attendance_corrections_commit_fk FOREIGN KEY (tenant_id, organization_id, commit_id)
    REFERENCES public.attendance_commits (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_corrections_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.attendance_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_corrections_intent_key UNIQUE (tenant_id, intent_id),
  -- One version per number per learner: a concurrent correction loses here, not later.
  CONSTRAINT attendance_corrections_version_key UNIQUE (commit_id, learner_id, version_no)
);

ALTER TABLE public.attendance_corrections ENABLE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS attendance_corrections_append_only ON public.attendance_corrections;
CREATE TRIGGER attendance_corrections_append_only
  BEFORE UPDATE OR DELETE ON public.attendance_corrections
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP TRIGGER IF EXISTS attendance_corrections_no_truncate ON public.attendance_corrections;
CREATE TRIGGER attendance_corrections_no_truncate
  BEFORE TRUNCATE ON public.attendance_corrections
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_attendance_append_only_guard();

DROP POLICY IF EXISTS attendance_corrections_deny_direct ON public.attendance_corrections;
CREATE POLICY attendance_corrections_deny_direct ON public.attendance_corrections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
