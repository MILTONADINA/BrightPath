-- FR-007 / US-60.5 (feature 60, conduct and due process).
-- Support (counseling) and money obligations are separate records linked to an
-- approved outcome (a disciplinary_sanctions row), each with its own approver.
-- The link carries no money: a fine is a separate finance operation referencing
-- the outcome id and is never stored on a sanction or on a conduct record.
-- The financial kind is disabled by default (no finance operation authority is
-- specified); the CHECK below keeps it unwritable until a reviewed migration
-- lifts it together with the finance operation contract.
-- Append-only official record; replays are keyed by (tenant_id, intent_id).
BEGIN;

CREATE TABLE IF NOT EXISTS public.conduct_outcome_obligations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  behavior_incident_id uuid NOT NULL,
  sanction_id          uuid NOT NULL REFERENCES public.disciplinary_sanctions(id) ON DELETE CASCADE,
  obligation_kind      text NOT NULL,
  linked_record_id     uuid NOT NULL,
  reason               text NOT NULL CHECK (length(btrim(reason)) > 0),
  intent_id            uuid NOT NULL,
  request_digest       text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  approved_by          uuid NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conduct_outcome_obligations_incident_fk
    FOREIGN KEY (behavior_incident_id, tenant_id)
    REFERENCES public.behavior_incidents (id, tenant_id) ON DELETE CASCADE,
  CONSTRAINT conduct_outcome_obligations_kind
    CHECK (obligation_kind IN ('support', 'financial')),
  CONSTRAINT conduct_outcome_obligations_financial_disabled
    CHECK (obligation_kind = 'support'),
  CONSTRAINT conduct_outcome_obligations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT conduct_outcome_obligations_one_link
    UNIQUE (tenant_id, sanction_id, obligation_kind, linked_record_id)
);

CREATE INDEX IF NOT EXISTS idx_conduct_outcome_obligations_outcome
  ON public.conduct_outcome_obligations (tenant_id, organization_id, sanction_id);

-- Append-only: corrections are new forward records, never edits.
CREATE OR REPLACE FUNCTION public.conduct_outcome_obligations_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'conduct outcome obligations are append-only'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS conduct_outcome_obligations_append_only ON public.conduct_outcome_obligations;
CREATE TRIGGER conduct_outcome_obligations_append_only
  BEFORE UPDATE OR DELETE ON public.conduct_outcome_obligations
  FOR EACH ROW EXECUTE FUNCTION public.conduct_outcome_obligations_append_only();

-- The NestJS backend (service_role) is the only reader and writer; it predicates
-- every query on tenant and school.
ALTER TABLE public.conduct_outcome_obligations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conduct_outcome_obligations_deny_direct ON public.conduct_outcome_obligations;
CREATE POLICY conduct_outcome_obligations_deny_direct ON public.conduct_outcome_obligations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
