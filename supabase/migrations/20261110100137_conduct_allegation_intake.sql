-- FR-001 / FR-004 / FR-009 (feature 60, conduct and due process).
-- An ALLEGATION record is the protected intake fact: the learner-facing status
-- is "allegation", the reporter's narrative is stored as reported, and the
-- occurred/reported instants carry the school time zone plus the vocabulary and
-- policy versions in force. It never holds a finding, a sanction or a guilt
-- label. Replays are keyed by (tenant_id, intent_id) so one report yields one
-- intake. Rows are append-only: a correction is a later record, not an UPDATE.
BEGIN;

-- Composite target so an allegation can only reference an incident of its own tenant.
ALTER TABLE public.behavior_incidents
  DROP CONSTRAINT IF EXISTS behavior_incidents_id_tenant_key;
ALTER TABLE public.behavior_incidents
  ADD CONSTRAINT behavior_incidents_id_tenant_key UNIQUE (id, tenant_id);

CREATE TABLE IF NOT EXISTS public.conduct_allegations (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id             uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id                  uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  behavior_incident_id        uuid NOT NULL,
  intent_id                   uuid NOT NULL,
  request_digest              text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  learner_status              text NOT NULL DEFAULT 'allegation' CHECK (learner_status = 'allegation'),
  narrative                   text NOT NULL CHECK (btrim(narrative) <> ''),
  reporter_user_id            uuid NOT NULL REFERENCES public.public_users(id),
  reporter_contact_permitted  boolean NOT NULL,
  occurred_at_instant         timestamptz NOT NULL,
  reported_at_instant         timestamptz NOT NULL,
  school_time_zone            text NOT NULL CHECK (btrim(school_time_zone) <> ''),
  vocabulary_version          text NOT NULL CHECK (btrim(vocabulary_version) <> ''),
  policy_version              text NOT NULL CHECK (btrim(policy_version) <> ''),
  triage_status               text NOT NULL CHECK (triage_status IN ('screened', 'emergency_escalation')),
  created_by                  uuid NOT NULL,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_allegations_occurred_before_reported CHECK (occurred_at_instant <= reported_at_instant),
  CONSTRAINT conduct_allegations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_allegations_incident_tenant_fk
    FOREIGN KEY (behavior_incident_id, tenant_id)
    REFERENCES public.behavior_incidents (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_allegations_tenant_school
  ON public.conduct_allegations (tenant_id, organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conduct_allegations_student
  ON public.conduct_allegations (tenant_id, student_id);

-- Append-only: an allegation is an official intake fact and cannot be rewritten.
CREATE OR REPLACE FUNCTION public.conduct_allegations_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'conduct allegations are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_allegations_append_only ON public.conduct_allegations;
CREATE TRIGGER conduct_allegations_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_allegations
  FOR EACH ROW EXECUTE FUNCTION public.conduct_allegations_append_only();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and school.
ALTER TABLE public.conduct_allegations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_allegations_deny_direct ON public.conduct_allegations;
CREATE POLICY conduct_allegations_deny_direct ON public.conduct_allegations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
