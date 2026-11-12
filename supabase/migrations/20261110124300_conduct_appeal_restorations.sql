-- FR-013 (feature 60, conduct and due process).
-- Restoration is a separate, append-only forward action that records what was
-- actually restored after an overturned appeal decision. It never rewrites the
-- finding, the hearing, the sanction or any academic or financial history; the
-- learner projection reads it alongside the decision. One restoration per
-- overturned decision; replays are keyed by (tenant_id, intent_id).
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_restorations (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  behavior_incident_id uuid NOT NULL,
  appeal_id           uuid NOT NULL REFERENCES public.conduct_appeals(id) ON DELETE CASCADE,
  appeal_decision_id  uuid NOT NULL REFERENCES public.conduct_appeal_decisions(id) ON DELETE CASCADE,
  intent_id           uuid NOT NULL,
  request_digest      text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  reasons             text NOT NULL,
  recorded_by         uuid NOT NULL,
  recorded_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_restorations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_restorations_one_per_decision UNIQUE (tenant_id, appeal_decision_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_restorations_appeal
  ON public.conduct_restorations (tenant_id, appeal_id);

-- Append-only: a restoration is an official record. Corrections are new records.
DROP TRIGGER IF EXISTS conduct_restorations_append_only ON public.conduct_restorations;
CREATE TRIGGER conduct_restorations_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_restorations
  FOR EACH ROW EXECUTE FUNCTION public.conduct_appeal_records_append_only();

-- The NestJS backend (service_role) is the only reader and writer; it predicates
-- every query on tenant and school.
ALTER TABLE public.conduct_restorations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_restorations_deny_direct ON public.conduct_restorations;
CREATE POLICY conduct_restorations_deny_direct ON public.conduct_restorations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
