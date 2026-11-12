-- FR-009 / FR-020 / US-60.1 (feature 60, conduct and due process).
-- The conduct investigator assignment. An investigator may only be assigned to a
-- case when the latest conduct_conflict_checks row for that person, case and role
-- 'investigator' is clear (enforced by the service, which refuses otherwise). Each
-- assignment is an append-only row, so a reassignment adds a row and never rewrites
-- an earlier investigator's attributable actions.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_investigations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id       uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  behavior_incident_id  uuid NOT NULL REFERENCES public.behavior_incidents(id) ON DELETE CASCADE,
  investigator_user_id  uuid NOT NULL,
  intent_id             uuid NOT NULL,
  request_digest        text NOT NULL,
  assigned_by           uuid NOT NULL,
  assigned_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_investigations_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_investigations_case
  ON public.conduct_investigations (tenant_id, behavior_incident_id, assigned_at DESC);

DROP TRIGGER IF EXISTS conduct_investigations_append_only
  ON public.conduct_investigations;
CREATE TRIGGER conduct_investigations_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_investigations
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

ALTER TABLE public.conduct_investigations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_investigations_deny_direct ON public.conduct_investigations;
CREATE POLICY conduct_investigations_deny_direct
  ON public.conduct_investigations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
