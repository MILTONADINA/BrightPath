-- BP-BOARDING-RETURN-001 (US-06.8 / FR-008): a return is recorded once from an
-- observed arrival, and discrepancies stay open for human reconciliation.
--
-- Expand-only. Adds the return intent to exeat_requests and one new
-- tenant-scoped table for return discrepancies. Both carry tenant_id and the
-- leaf organization_id; RLS is enabled with a deny-all policy for client roles
-- (the backend, service_role, is the only reader and writer and predicates
-- tenant and school explicitly).
--
-- Expected return time is never observed arrival: sign_in_time holds the
-- observed arrival supplied by the house parent, and the leave's leave_end is
-- only compared against it to set is_late_return. No incident or health
-- workflow is closed by a return (FR-008).

BEGIN;

ALTER TABLE public.exeat_requests
  ADD COLUMN IF NOT EXISTS return_intent_id UUID,
  ADD COLUMN IF NOT EXISTS return_intent_digest VARCHAR(64);

ALTER TABLE public.exeat_requests
  ADD CONSTRAINT exeat_requests_return_intent_digest_check
    CHECK (return_intent_digest IS NULL OR return_intent_digest ~ '^[0-9a-f]{64}$');

CREATE TABLE IF NOT EXISTS public.boarding_return_discrepancies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  exeat_id UUID NOT NULL REFERENCES public.exeat_requests(id) ON DELETE CASCADE,
  kind VARCHAR(40) NOT NULL,
  intent_id UUID,
  observed_at TIMESTAMPTZ NOT NULL,
  recorded_by UUID NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'open',
  resolution_note VARCHAR(1000),
  resolved_by UUID,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_return_discrepancies_kind_check
    CHECK (kind IN ('DUPLICATE_RETURN', 'RETURN_WITHOUT_DEPARTURE', 'RETURN_BEFORE_DEPARTURE')),
  CONSTRAINT boarding_return_discrepancies_status_check
    CHECK (status IN ('open', 'resolved')),
  CONSTRAINT boarding_return_discrepancies_resolution_check
    CHECK ((status = 'resolved') = (resolved_at IS NOT NULL AND resolved_by IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS boarding_return_discrepancies_open_idx
  ON public.boarding_return_discrepancies (tenant_id, organization_id, status, created_at);

ALTER TABLE public.boarding_return_discrepancies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_return_discrepancies_deny_direct ON public.boarding_return_discrepancies;
CREATE POLICY boarding_return_discrepancies_deny_direct ON public.boarding_return_discrepancies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_return_discrepancies FROM anon, authenticated;

COMMIT;
