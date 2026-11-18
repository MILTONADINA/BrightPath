-- FR-020 / US-90.10 (BP-BLUEPRINT-0588-001): a transcript fee is an approved
-- exact-money obligation (decimal string, ISO 4217 currency, minor-unit exponent,
-- schedule version), never a Boolean. Obligations are append-only. A later
-- obligation supersedes an earlier one only with a strictly higher schedule_version,
-- and the earlier row is retained, so supersession is verifiable.
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.transcript_fee_obligations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  request_id uuid NOT NULL REFERENCES public.transcript_requests(id) ON DELETE CASCADE,
  intent_id uuid NOT NULL,
  amount text NOT NULL CHECK (amount ~ '^(0|[1-9][0-9]*)(\.[0-9]{1,3})?$'),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  minor_unit_exponent smallint NOT NULL CHECK (minor_unit_exponent BETWEEN 0 AND 3),
  schedule_version integer NOT NULL CHECK (schedule_version >= 1),
  recorded_by uuid NOT NULL REFERENCES public.users(id) ON DELETE NO ACTION,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transcript_fee_amount_scale CHECK (
    length(split_part(amount, '.', 2)) <= minor_unit_exponent
  ),
  CONSTRAINT transcript_fee_version_unique UNIQUE (tenant_id, request_id, schedule_version),
  CONSTRAINT transcript_fee_intent_unique UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS transcript_fee_obligations_request_idx
  ON public.transcript_fee_obligations (tenant_id, request_id, schedule_version DESC);

CREATE INDEX IF NOT EXISTS transcript_fee_obligations_recorded_by_fk_idx
  ON public.transcript_fee_obligations (recorded_by);

CREATE OR REPLACE FUNCTION public.transcript_fee_obligations_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'transcript_fee_obligations rows are append-only; supersede with a higher schedule_version'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS transcript_fee_obligations_append_only_guard ON public.transcript_fee_obligations;
CREATE TRIGGER transcript_fee_obligations_append_only_guard
  BEFORE UPDATE OR DELETE ON public.transcript_fee_obligations
  FOR EACH ROW EXECUTE FUNCTION public.transcript_fee_obligations_append_only();

ALTER TABLE public.transcript_fee_obligations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transcript_fee_obligations_deny_direct ON public.transcript_fee_obligations;
CREATE POLICY transcript_fee_obligations_deny_direct ON public.transcript_fee_obligations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.transcript_fee_obligations FROM anon, authenticated;

COMMIT;
