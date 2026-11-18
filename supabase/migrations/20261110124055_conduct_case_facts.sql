-- FR-003 (feature 60, conduct and due process; BP-BLUEPRINT-0736-001).
-- A conduct case is not one mutable status. Protective measure, investigation,
-- allegation, evidence disclosure, finding, sanction, appeal, correction and
-- restoration are separate, versioned facts. Each fact carries its own kind,
-- its own version sequence per incident, its own authority actor and reason
-- code. Rows are append-only; a later fact supersedes an earlier one by version,
-- never by rewriting it. behavior_incidents.status is not written by this table.
-- Replays are keyed by (tenant_id, intent_id) so one request yields one fact.
BEGIN;

-- Composite target so a fact can only reference an incident of its own tenant.
-- Added only when absent: an earlier conduct migration may already hold FKs on it.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'behavior_incidents_id_tenant_key'
      AND conrelid = 'public.behavior_incidents'::regclass
  ) THEN
    ALTER TABLE public.behavior_incidents
      ADD CONSTRAINT behavior_incidents_id_tenant_key UNIQUE (id, tenant_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.conduct_case_facts (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  incident_id        uuid NOT NULL,
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  fact_kind          text NOT NULL CHECK (fact_kind IN (
                       'protective_measure',
                       'investigation',
                       'allegation',
                       'evidence_disclosure',
                       'finding',
                       'sanction',
                       'appeal',
                       'correction',
                       'restoration')),
  fact_version       integer NOT NULL CHECK (fact_version >= 1),
  reason_code        text NOT NULL CHECK (char_length(reason_code) BETWEEN 1 AND 120),
  authority_actor    uuid NOT NULL,
  recorded_by        uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_case_facts_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_case_facts_version_key UNIQUE (tenant_id, incident_id, fact_kind, fact_version),
  CONSTRAINT conduct_case_facts_incident_tenant_fk
    FOREIGN KEY (incident_id, tenant_id)
    REFERENCES public.behavior_incidents (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_case_facts_incident
  ON public.conduct_case_facts (tenant_id, incident_id, fact_kind, fact_version);

-- Append-only: a case fact is an official record and cannot be rewritten.
CREATE OR REPLACE FUNCTION public.conduct_case_facts_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'conduct case facts are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_case_facts_append_only ON public.conduct_case_facts;
CREATE TRIGGER conduct_case_facts_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_case_facts
  FOR EACH ROW EXECUTE FUNCTION public.conduct_case_facts_append_only();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and incident.
ALTER TABLE public.conduct_case_facts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_case_facts_deny_direct ON public.conduct_case_facts;
CREATE POLICY conduct_case_facts_deny_direct ON public.conduct_case_facts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
