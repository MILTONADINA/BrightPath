-- BP-COMMS-READ-ACK-AC-001 / BP-COMMS-PROVIDER-ACCEPT-001 (features/feature-09 FR-014).
-- Evidence that a provider accepted one outbound SMS. A row is written only by the
-- provider-acceptance writer on an accepted provider response; a status flag, a
-- read watermark or a log entry can never create one. 'delivered' is derived from
-- this record and nothing else. Append-only: acceptance is evidence.
BEGIN;

CREATE TABLE IF NOT EXISTS public.communication_provider_acceptances (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  channel              text NOT NULL CHECK (channel IN ('sms')),
  provider             text NOT NULL CHECK (char_length(provider) BETWEEN 1 AND 40),
  provider_reference   text NOT NULL CHECK (char_length(provider_reference) BETWEEN 1 AND 200),
  accepted_at          timestamptz NOT NULL DEFAULT now(),
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT communication_provider_acceptances_reference_key
    UNIQUE (tenant_id, channel, provider, provider_reference)
);

CREATE OR REPLACE FUNCTION public.communication_provider_acceptances_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS communication_provider_acceptances_guard ON public.communication_provider_acceptances;
CREATE TRIGGER communication_provider_acceptances_guard
  BEFORE UPDATE OR DELETE ON public.communication_provider_acceptances
  FOR EACH ROW EXECUTE FUNCTION public.communication_provider_acceptances_append_only_guard();

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant.
ALTER TABLE public.communication_provider_acceptances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS communication_provider_acceptances_deny_direct ON public.communication_provider_acceptances;
CREATE POLICY communication_provider_acceptances_deny_direct ON public.communication_provider_acceptances
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
