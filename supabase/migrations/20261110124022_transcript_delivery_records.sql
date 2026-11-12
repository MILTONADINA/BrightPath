-- FR-017 / US-90.9 (BP-BLUEPRINT-0587-001): a transcript disclosure records DELIVERY
-- to a recipient and nothing more. Delivery records are append-only; the outcome
-- (acceptance, recognition, reliance) is a separate claim that only an authenticated
-- outcome source can write (outcome_status 'evidenced'). The API never writes
-- 'evidenced'; it records 'not_evidenced'.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_delivery_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  request_id uuid NOT NULL REFERENCES public.transcript_requests(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL,
  purpose_code text NOT NULL CHECK (length(btrim(purpose_code)) > 0),
  recipient_id text NOT NULL CHECK (length(btrim(recipient_id)) > 0),
  delivered_at timestamptz NOT NULL,
  claim text NOT NULL DEFAULT 'delivery_only' CHECK (claim = 'delivery_only'),
  outcome_status text NOT NULL DEFAULT 'not_evidenced'
    CHECK (outcome_status IN ('not_evidenced', 'evidenced')),
  outcome_evidence_id text NULL,
  outcome_observed_at timestamptz NULL,
  recorded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_delivery_outcome_shape CHECK (
    (outcome_status = 'not_evidenced' AND outcome_evidence_id IS NULL AND outcome_observed_at IS NULL)
    OR (outcome_status = 'evidenced' AND outcome_evidence_id IS NOT NULL AND outcome_observed_at IS NOT NULL)
  ),
  CONSTRAINT transcript_delivery_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_delivery_records_request_idx
  ON public.transcript_delivery_records (tenant_id, request_id);

CREATE INDEX IF NOT EXISTS transcript_delivery_records_request_id_fk_idx
  ON public.transcript_delivery_records (request_id);

CREATE INDEX IF NOT EXISTS transcript_delivery_records_recorded_by_fk_idx
  ON public.transcript_delivery_records (recorded_by);

CREATE OR REPLACE FUNCTION public.transcript_delivery_records_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'transcript_delivery_records rows are append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_delivery_records_append_only_guard ON public.transcript_delivery_records;
CREATE TRIGGER transcript_delivery_records_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_delivery_records
  FOR EACH ROW EXECUTE FUNCTION public.transcript_delivery_records_append_only();

ALTER TABLE public.transcript_delivery_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_delivery_records_deny_direct ON public.transcript_delivery_records;
CREATE POLICY transcript_delivery_records_deny_direct ON public.transcript_delivery_records
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_delivery_records FROM anon, authenticated;

COMMIT;
