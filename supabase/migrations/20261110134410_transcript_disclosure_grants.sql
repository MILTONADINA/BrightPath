-- FR-016 / US-90.9 (BP-BLUEPRINT-0587-001) and FR-022 (withdrawal of publication
-- permission): disclosure grants are append-only per (purpose, recipient). The latest row
-- for a pair is its current state; a 'withdrawn' row refuses new disclosure for that pair.
-- Transcript request selections are append-only: the purpose, recipient and transcript
-- type a requester selected, each checked against the current grant at selection time.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_disclosure_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL,
  purpose_code text NOT NULL CHECK (length(btrim(purpose_code)) BETWEEN 1 AND 64),
  recipient_id text NOT NULL CHECK (length(btrim(recipient_id)) BETWEEN 1 AND 200),
  status text NOT NULL CHECK (status IN ('granted', 'withdrawn')),
  granted_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_disclosure_grants_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_disclosure_grants_pair_idx
  ON public.transcript_disclosure_grants (tenant_id, purpose_code, recipient_id, recorded_at);

CREATE INDEX IF NOT EXISTS transcript_disclosure_grants_granted_by_fk_idx
  ON public.transcript_disclosure_grants (granted_by);

CREATE TABLE IF NOT EXISTS public.transcript_request_selections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  request_id uuid NOT NULL REFERENCES public.transcript_requests(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL,
  purpose_code text NOT NULL CHECK (length(btrim(purpose_code)) BETWEEN 1 AND 64),
  recipient_id text NOT NULL CHECK (length(btrim(recipient_id)) BETWEEN 1 AND 200),
  transcript_type text NOT NULL CHECK (transcript_type IN ('official', 'unofficial')),
  selected_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  selected_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_request_selections_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_request_selections_request_idx
  ON public.transcript_request_selections (tenant_id, request_id, selected_at);

CREATE INDEX IF NOT EXISTS transcript_request_selections_request_id_fk_idx
  ON public.transcript_request_selections (request_id);

CREATE INDEX IF NOT EXISTS transcript_request_selections_selected_by_fk_idx
  ON public.transcript_request_selections (selected_by);

CREATE OR REPLACE FUNCTION public.transcript_fr016_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% rows are append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_disclosure_grants_append_only_guard ON public.transcript_disclosure_grants;
CREATE TRIGGER transcript_disclosure_grants_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_disclosure_grants
  FOR EACH ROW EXECUTE FUNCTION public.transcript_fr016_append_only();

DROP TRIGGER IF EXISTS transcript_request_selections_append_only_guard ON public.transcript_request_selections;
CREATE TRIGGER transcript_request_selections_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_request_selections
  FOR EACH ROW EXECUTE FUNCTION public.transcript_fr016_append_only();

ALTER TABLE public.transcript_disclosure_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcript_request_selections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_disclosure_grants_deny_direct ON public.transcript_disclosure_grants;
CREATE POLICY transcript_disclosure_grants_deny_direct ON public.transcript_disclosure_grants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS transcript_request_selections_deny_direct ON public.transcript_request_selections;
CREATE POLICY transcript_request_selections_deny_direct ON public.transcript_request_selections
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_disclosure_grants FROM anon, authenticated;
REVOKE ALL ON public.transcript_request_selections FROM anon, authenticated;

COMMIT;
