-- FR-002 / US-60.2 (feature 60, conduct and due process).
-- An emergency protective measure is its own append-only record, never a
-- finding or a sanction. It carries the least restrictive approved action, a
-- named safety authority, an expiry and an independent review-by time that must
-- fall after creation and no later than expiry. Replays are keyed by
-- (tenant_id, intent_id); rows are never rewritten.
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_protective_measures (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id          uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  behavior_incident_id uuid NOT NULL,
  intent_id           uuid NOT NULL,
  request_digest      text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  action              text NOT NULL CHECK (action IN (
                        'monitoring', 'supervised_contact',
                        'temporary_seat_change', 'temporary_separation')),
  safety_authority_id uuid NOT NULL,
  reason_code         text NOT NULL CHECK (reason_code ~ '^[a-z0-9_]+$'),
  created_at          timestamptz NOT NULL DEFAULT now(),
  review_by           timestamptz NOT NULL,
  expires_at          timestamptz NOT NULL,
  created_by          uuid NOT NULL,
  CONSTRAINT conduct_protective_measures_window CHECK (
    created_at < review_by AND review_by <= expires_at),
  CONSTRAINT conduct_protective_measures_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_protective_measures_incident_tenant_fk
    FOREIGN KEY (behavior_incident_id, tenant_id)
    REFERENCES public.behavior_incidents (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_protective_measures_tenant_school
  ON public.conduct_protective_measures (tenant_id, organization_id, review_by);
CREATE INDEX IF NOT EXISTS idx_conduct_protective_measures_incident
  ON public.conduct_protective_measures (tenant_id, behavior_incident_id);

-- Append-only: a protective measure is an official safety fact and cannot be rewritten.
CREATE OR REPLACE FUNCTION public.conduct_protective_measures_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'conduct protective measures are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_protective_measures_append_only ON public.conduct_protective_measures;
CREATE TRIGGER conduct_protective_measures_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_protective_measures
  FOR EACH ROW EXECUTE FUNCTION public.conduct_protective_measures_append_only();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and school.
ALTER TABLE public.conduct_protective_measures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_protective_measures_deny_direct ON public.conduct_protective_measures;
CREATE POLICY conduct_protective_measures_deny_direct ON public.conduct_protective_measures
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
