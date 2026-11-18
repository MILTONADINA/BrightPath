-- BP-BOARDING-DEPART-001 (US-06.6 / FR-006): a departure is its own custody
-- transition, recorded once per leave with time and recipient evidence.
--
-- Expand-only, new table. Tenant-scoped: tenant_id plus the leaf school
-- organization_id, RLS enabled, and a deny-all policy for client roles; the
-- backend (service_role, which bypasses RLS) is the only reader and writer and
-- predicates tenant and school explicitly. The exeat row keeps its status and
-- sign_out_* columns in step with this row inside one transaction.
--
-- Data minimisation (FR-013): recipient name and relationship only. No contact
-- number and no welfare or clinical content.

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_departures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  exeat_id UUID NOT NULL REFERENCES public.exeat_requests(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  intent_id UUID NOT NULL,
  intent_digest VARCHAR(64) NOT NULL,
  departed_at TIMESTAMPTZ NOT NULL,
  recorded_by UUID NOT NULL,
  recipient_name VARCHAR(255) NOT NULL,
  recipient_relationship VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_departures_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT boarding_departures_exeat_key UNIQUE (tenant_id, exeat_id),
  CONSTRAINT boarding_departures_digest_check
    CHECK (intent_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT boarding_departures_recipient_check
    CHECK (length(btrim(recipient_name)) > 0 AND length(btrim(recipient_relationship)) > 0)
);

CREATE INDEX IF NOT EXISTS boarding_departures_scope_idx
  ON public.boarding_departures (tenant_id, organization_id, student_id);

ALTER TABLE public.boarding_departures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_departures_deny_direct ON public.boarding_departures;
CREATE POLICY boarding_departures_deny_direct ON public.boarding_departures
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_departures FROM anon, authenticated;

COMMIT;
