-- US-07.5 / FR-005 (BP-HEALTH-EMERGENCY-ACTION-001): a human-authorized emergency
-- or break-glass care/support action is recorded with its actor, reason, the
-- minimum disclosure and a review state. An application alert is never a row
-- here and never verifies safety; manual procedures are not blocked by this table.
BEGIN;

CREATE TABLE IF NOT EXISTS public.clinical_emergency_actions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id  uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  learner_id       uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  actor_id         uuid NOT NULL,
  window_id        uuid NOT NULL,
  intent_id        uuid NOT NULL,
  reason           text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  disclosure_scope text NOT NULL CHECK (btrim(disclosure_scope) <> '' AND char_length(disclosure_scope) <= 64),
  -- Every action opens for review; the review itself is a later, separate record.
  review_state     text NOT NULL DEFAULT 'review_required'
                   CHECK (review_state = 'review_required'),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_emergency_actions_tenant_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT clinical_emergency_actions_org_tenant_fk
    FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_clinical_emergency_actions_scope
  ON public.clinical_emergency_actions (tenant_id, organization_id, learner_id, created_at);

-- Recorded actions are attributable history: they are never edited in place or
-- deleted; a review is recorded as a later, separate record.
CREATE OR REPLACE FUNCTION public.clinical_emergency_actions_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'clinical emergency actions are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS clinical_emergency_actions_immutable ON public.clinical_emergency_actions;
CREATE TRIGGER clinical_emergency_actions_immutable
  BEFORE UPDATE OR DELETE ON public.clinical_emergency_actions
  FOR EACH ROW EXECUTE FUNCTION public.clinical_emergency_actions_immutable();

ALTER TABLE public.clinical_emergency_actions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS clinical_emergency_actions_deny_direct ON public.clinical_emergency_actions;
CREATE POLICY clinical_emergency_actions_deny_direct ON public.clinical_emergency_actions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
