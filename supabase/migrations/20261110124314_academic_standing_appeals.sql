-- FR-028 (BP-BLUEPRINT-0594-001): an academic standing appeal is an append-only event
-- log. A filing is one per decision; an outcome is one per filing, reasoned and immutable.
-- A filing after the appeal deadline carries a recorded exception reason. The school
-- predicate and reviewer conflict rules are enforced in the service; the shape rules here.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.academic_standing_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  decision_id uuid NOT NULL REFERENCES public.academic_standing_decisions(id) ON DELETE NO ACTION,
  intent_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('filed', 'outcome')),
  appeal_id uuid REFERENCES public.academic_standing_appeals(id) ON DELETE NO ACTION,
  filed_after_deadline boolean NOT NULL DEFAULT false,
  deadline_exception_reason text CHECK (
    deadline_exception_reason IS NULL OR length(btrim(deadline_exception_reason)) BETWEEN 1 AND 2000
  ),
  outcome text CHECK (outcome IN ('upheld', 'overturned')),
  reason text CHECK (reason IS NULL OR length(btrim(reason)) BETWEEN 1 AND 2000),
  actor_id uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_standing_appeals_kind_shape CHECK (
    (kind = 'filed' AND appeal_id IS NULL AND outcome IS NULL AND reason IS NULL)
    OR (kind = 'outcome' AND appeal_id IS NOT NULL AND outcome IS NOT NULL AND reason IS NOT NULL)
  ),
  CONSTRAINT academic_standing_appeals_exception_required CHECK (
    NOT filed_after_deadline OR deadline_exception_reason IS NOT NULL
  ),
  CONSTRAINT academic_standing_appeals_intent_unique UNIQUE (tenant_id, intent_id)
);

-- One filing per decision, and one outcome per filing (immutable once recorded).
CREATE UNIQUE INDEX IF NOT EXISTS academic_standing_appeals_one_filing_unique
  ON public.academic_standing_appeals (tenant_id, decision_id) WHERE kind = 'filed';
CREATE UNIQUE INDEX IF NOT EXISTS academic_standing_appeals_one_outcome_unique
  ON public.academic_standing_appeals (tenant_id, appeal_id) WHERE kind = 'outcome';

CREATE INDEX IF NOT EXISTS academic_standing_appeals_student_fk_idx
  ON public.academic_standing_appeals (student_id);
CREATE INDEX IF NOT EXISTS academic_standing_appeals_appeal_fk_idx
  ON public.academic_standing_appeals (appeal_id);
CREATE INDEX IF NOT EXISTS academic_standing_appeals_actor_fk_idx
  ON public.academic_standing_appeals (actor_id);

CREATE OR REPLACE FUNCTION public.academic_standing_appeals_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'academic_standing_appeals rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS academic_standing_appeals_append_only_guard
  ON public.academic_standing_appeals;
CREATE TRIGGER academic_standing_appeals_append_only_guard
  BEFORE UPDATE OR DELETE ON public.academic_standing_appeals
  FOR EACH ROW EXECUTE FUNCTION public.academic_standing_appeals_append_only();

ALTER TABLE public.academic_standing_appeals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academic_standing_appeals_deny_direct ON public.academic_standing_appeals;
CREATE POLICY academic_standing_appeals_deny_direct ON public.academic_standing_appeals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.academic_standing_appeals FROM anon, authenticated;

COMMIT;
