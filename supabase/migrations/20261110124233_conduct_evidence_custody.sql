-- FR-005 (feature 60, conduct and due process).
-- Evidence is a typed reference to an object, never the bytes (file lifecycle is
-- disabled in release 1). Each reference carries an append-only custody chain:
-- every event commits to the previous chain digest, so a gap or edit is
-- detectable. Quarantine and correction are later events; the lawful original
-- event is never rewritten. Replays are keyed by (tenant_id, intent_id).
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_evidence_items (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  student_id           uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  behavior_incident_id uuid NOT NULL,
  intent_id            uuid NOT NULL,
  request_digest       text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  reference_type       text NOT NULL CHECK (reference_type IN (
                         'document', 'image', 'statement_reference', 'other')),
  object_digest        text NOT NULL CHECK (object_digest ~ '^[0-9a-f]{64}$'),
  created_by           uuid NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_evidence_items_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_evidence_items_incident_tenant_fk
    FOREIGN KEY (behavior_incident_id, tenant_id)
    REFERENCES public.behavior_incidents (id, tenant_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_evidence_items_incident
  ON public.conduct_evidence_items (tenant_id, behavior_incident_id);

CREATE TABLE IF NOT EXISTS public.conduct_custody_events (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  evidence_item_id uuid NOT NULL REFERENCES public.conduct_evidence_items(id) ON DELETE CASCADE,
  intent_id        uuid NOT NULL,
  request_digest   text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  seq              integer NOT NULL CHECK (seq >= 1),
  kind             text NOT NULL CHECK (kind IN (
                     'ingested', 'quarantined', 'released', 'correction_appended')),
  object_digest    text NOT NULL CHECK (object_digest ~ '^[0-9a-f]{64}$'),
  custodian_id     uuid NOT NULL,
  chain_digest     text NOT NULL CHECK (chain_digest ~ '^[0-9a-f]{64}$'),
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_custody_events_seq_key UNIQUE (evidence_item_id, seq),
  CONSTRAINT conduct_custody_events_intent_key UNIQUE (tenant_id, intent_id)
);

-- Append-only: items and custody events are official evidence facts. A correction
-- is a new event; nothing is updated or deleted.
CREATE OR REPLACE FUNCTION public.conduct_evidence_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'conduct evidence and custody events are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_evidence_items_append_only ON public.conduct_evidence_items;
CREATE TRIGGER conduct_evidence_items_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_evidence_items
  FOR EACH ROW EXECUTE FUNCTION public.conduct_evidence_append_only();

DROP TRIGGER IF EXISTS conduct_custody_events_append_only ON public.conduct_custody_events;
CREATE TRIGGER conduct_custody_events_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_custody_events
  FOR EACH ROW EXECUTE FUNCTION public.conduct_evidence_append_only();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and school.
ALTER TABLE public.conduct_evidence_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conduct_custody_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_evidence_items_deny_direct ON public.conduct_evidence_items;
CREATE POLICY conduct_evidence_items_deny_direct ON public.conduct_evidence_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS conduct_custody_events_deny_direct ON public.conduct_custody_events;
CREATE POLICY conduct_custody_events_deny_direct ON public.conduct_custody_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
