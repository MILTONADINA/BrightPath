-- J164 / feature-17 FR-010: additive effective-dated, retained HR decisions.
-- Existing assignments are not mapped, rewritten or imported.
-- Forward recovery: withdraw the assignment revoke routes. Ending rows are history and stay.
BEGIN;
ALTER TABLE public.hr_staff_assignments
  ADD COLUMN actor_id uuid,
  ADD COLUMN intent_id uuid,
  ADD COLUMN decision_action text,
  ADD COLUMN decision_reason text,
  ADD COLUMN evidence_ref text,
  ADD COLUMN evidence_provenance text,
  ADD COLUMN prior_id uuid,
  ADD CONSTRAINT hr_staff_assignment_decision_check CHECK
    (intent_id IS NULL OR (actor_id IS NOT NULL
      AND coalesce(decision_action IN ('ISSUE', 'CORRECT'), false)
      AND coalesce(btrim(decision_reason) <> '', false)
      AND coalesce(btrim(evidence_ref) <> '', false)
      AND coalesce(btrim(evidence_provenance) <> '', false)));
CREATE UNIQUE INDEX hr_staff_assignment_scope_key
  ON public.hr_staff_assignments (tenant_id, organization_id, id);
CREATE UNIQUE INDEX hr_staff_assignment_intent_key
  ON public.hr_staff_assignments (tenant_id, organization_id, intent_id);
ALTER TABLE public.hr_staff_assignments
  ADD CONSTRAINT hr_staff_assignment_prior_fk
  FOREIGN KEY (tenant_id, organization_id, prior_id)
  REFERENCES public.hr_staff_assignments (tenant_id, organization_id, id) ON DELETE RESTRICT;
CREATE TABLE public.hr_staff_assignment_endings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  organization_id uuid NOT NULL,
  assignment_id uuid NOT NULL,
  effective_at date NOT NULL,
  actor_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  decision_action text NOT NULL CHECK (decision_action IN ('REVOKE', 'CORRECT', 'CANCEL')),
  decision_reason text NOT NULL CHECK (btrim(decision_reason) <> ''),
  evidence_ref text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  evidence_provenance text NOT NULL CHECK (btrim(evidence_provenance) <> ''),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hr_staff_ending_assignment_fk
    FOREIGN KEY (tenant_id, organization_id, assignment_id)
    REFERENCES public.hr_staff_assignments (tenant_id, organization_id, id) ON DELETE RESTRICT,
  -- One revocation ends the revoked row and each replacement it cancels.
  CONSTRAINT hr_staff_ending_intent_key UNIQUE (tenant_id, organization_id, intent_id, assignment_id)
);
-- Several endings may name one assignment: a later decision can only bring the
-- end forward, and the earliest effective_at is the end.
CREATE INDEX hr_staff_ending_assignment_idx
  ON public.hr_staff_assignment_endings (tenant_id, organization_id, assignment_id, effective_at);
ALTER TABLE public.hr_staff_assignment_endings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.hr_staff_assignment_endings FROM anon, authenticated;
CREATE POLICY hr_staff_assignment_endings_deny_direct
  ON public.hr_staff_assignment_endings FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER hr_staff_ending_append_only
  BEFORE UPDATE OR DELETE ON public.hr_staff_assignment_endings
  FOR EACH ROW EXECUTE FUNCTION public.bp_hr_append_only_guard();
CREATE TRIGGER hr_staff_ending_no_truncate
  BEFORE TRUNCATE ON public.hr_staff_assignment_endings
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_hr_append_only_guard();
CREATE FUNCTION public.bp_hr_staff_assignment_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'governed HR assignment is append-only' USING ERRCODE = '42501';
END;
$$;
CREATE TRIGGER hr_staff_assignment_immutable
  BEFORE UPDATE OR DELETE ON public.hr_staff_assignments
  FOR EACH ROW WHEN (OLD.intent_id IS NOT NULL)
  EXECUTE FUNCTION public.bp_hr_staff_assignment_immutable();
CREATE TRIGGER hr_staff_assignment_no_truncate
  BEFORE TRUNCATE ON public.hr_staff_assignments
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_hr_append_only_guard();
COMMIT;
