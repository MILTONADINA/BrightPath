-- FR-009 / FR-011 / FR-013 / US-60.6 (feature 60, conduct and due process).
-- The conduct conflict register. Each row is one conflict check of one named
-- person for one case and one role (investigator, decision_maker,
-- appeal_reviewer, executor). A decision is only permitted when the latest
-- check for that person and role exists; a declared conflict refuses it. The
-- register is append-only, so a check is never silently rewritten.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_conflict_checks (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  behavior_incident_id  uuid NOT NULL REFERENCES public.behavior_incidents(id) ON DELETE CASCADE,
  person_user_id        uuid NOT NULL,
  role                  text NOT NULL CHECK (role IN (
                          'investigator', 'decision_maker', 'appeal_reviewer', 'executor')),
  conflict_declared     boolean NOT NULL,
  intent_id             uuid NOT NULL,
  checked_by            uuid NOT NULL,
  checked_at            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_conflict_checks_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_conflict_checks_lookup
  ON public.conduct_conflict_checks (tenant_id, behavior_incident_id, person_user_id, role, checked_at DESC);

DROP TRIGGER IF EXISTS conduct_conflict_checks_append_only
  ON public.conduct_conflict_checks;
CREATE TRIGGER conduct_conflict_checks_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_conflict_checks
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

ALTER TABLE public.conduct_conflict_checks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_conflict_checks_deny_direct ON public.conduct_conflict_checks;
CREATE POLICY conduct_conflict_checks_deny_direct
  ON public.conduct_conflict_checks
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
