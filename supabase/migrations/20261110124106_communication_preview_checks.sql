-- BP-COMMS-EMAIL-DISCLOSURE-001 / BP-COMMS-SMS-DISCLOSURE-001 (features/feature-09
-- FR-002, FR-017). Each preview check records the minimisation decision taken for
-- an outbound email subject-and-opening or SMS body before any provider effect.
-- Rows carry category names only, never the matched text. Append-only: a recorded
-- decision cannot be rewritten or removed through the database.
BEGIN;

CREATE TABLE IF NOT EXISTS public.communication_preview_checks (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL CHECK (char_length(request_digest) = 64),
  channel            text NOT NULL CHECK (channel IN ('email', 'sms')),
  decision           text NOT NULL CHECK (decision IN ('allowed', 'refused')),
  categories         text[] NOT NULL DEFAULT '{}',
  preview_chars      integer NOT NULL CHECK (preview_chars >= 0),
  actor_id           uuid NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT communication_preview_checks_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_communication_preview_checks_tenant_org
  ON public.communication_preview_checks (tenant_id, organization_id, created_at DESC);

-- Append-only: a recorded decision can never be rewritten or removed.
CREATE OR REPLACE FUNCTION public.communication_preview_checks_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'communication_preview_checks is append-only'
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

DROP TRIGGER IF EXISTS communication_preview_checks_guard ON public.communication_preview_checks;
CREATE TRIGGER communication_preview_checks_guard
  BEFORE UPDATE OR DELETE ON public.communication_preview_checks
  FOR EACH ROW EXECUTE FUNCTION public.communication_preview_checks_guard();

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- writer and it predicates every query on tenant and school.
ALTER TABLE public.communication_preview_checks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS communication_preview_checks_deny_direct ON public.communication_preview_checks;
CREATE POLICY communication_preview_checks_deny_direct ON public.communication_preview_checks
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
