-- BP-BOARDING-HANDOVER-001 (US-06.7 / FR-007): custody handover to a recipient
-- whose authority is checked now. A leave approval, a guardian label or a
-- contact number never authorizes a handover; only an explicit, active
-- recipient authorization row does.
--
-- Expand-only, new tables. Each carries tenant_id plus the leaf organization_id,
-- has RLS enabled and a deny-all policy for client roles. The backend
-- (service_role, which bypasses RLS) is the only reader and writer and
-- predicates tenant and school explicitly.
--
-- Data minimisation (FR-013): recipient name and relationship only; no contact
-- number and no welfare or clinical content.

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_recipient_authorizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  recipient_name VARCHAR(255) NOT NULL,
  recipient_relationship VARCHAR(100) NOT NULL,
  recipient_user_id UUID,
  intent_id UUID NOT NULL,
  intent_digest VARCHAR(64) NOT NULL,
  authorized_by UUID NOT NULL,
  authorized_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status VARCHAR(16) NOT NULL DEFAULT 'active',
  disputed_by UUID,
  disputed_at TIMESTAMPTZ,
  CONSTRAINT boarding_recipient_authorizations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT boarding_recipient_authorizations_digest_check
    CHECK (intent_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT boarding_recipient_authorizations_status_check
    CHECK (status IN ('active', 'disputed', 'revoked')),
  CONSTRAINT boarding_recipient_authorizations_name_check
    CHECK (length(btrim(recipient_name)) > 0 AND length(btrim(recipient_relationship)) > 0),
  CONSTRAINT boarding_recipient_authorizations_dispute_check
    CHECK ((status = 'disputed') = (disputed_at IS NOT NULL AND disputed_by IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS boarding_recipient_authorizations_scope_idx
  ON public.boarding_recipient_authorizations (tenant_id, organization_id, student_id);

CREATE TABLE IF NOT EXISTS public.boarding_handover_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  recipient_authorization_id UUID NOT NULL
    REFERENCES public.boarding_recipient_authorizations(id) ON DELETE CASCADE,
  intent_id UUID NOT NULL,
  reason VARCHAR(500) NOT NULL,
  opened_by UUID NOT NULL,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_handover_disputes_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT boarding_handover_disputes_reason_check
    CHECK (length(btrim(reason)) > 0)
);

CREATE TABLE IF NOT EXISTS public.boarding_handovers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  exeat_id UUID NOT NULL REFERENCES public.exeat_requests(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  recipient_authorization_id UUID NOT NULL
    REFERENCES public.boarding_recipient_authorizations(id) ON DELETE RESTRICT,
  intent_id UUID NOT NULL,
  intent_digest VARCHAR(64) NOT NULL,
  handed_over_at TIMESTAMPTZ NOT NULL,
  evidence_ref VARCHAR(255) NOT NULL,
  recorded_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_handovers_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT boarding_handovers_exeat_key UNIQUE (tenant_id, exeat_id),
  CONSTRAINT boarding_handovers_digest_check
    CHECK (intent_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT boarding_handovers_evidence_check
    CHECK (length(btrim(evidence_ref)) > 0)
);

CREATE INDEX IF NOT EXISTS boarding_handovers_scope_idx
  ON public.boarding_handovers (tenant_id, organization_id, student_id);

ALTER TABLE public.boarding_recipient_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boarding_handover_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boarding_handovers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_recipient_authorizations_deny_direct ON public.boarding_recipient_authorizations;
CREATE POLICY boarding_recipient_authorizations_deny_direct ON public.boarding_recipient_authorizations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS boarding_handover_disputes_deny_direct ON public.boarding_handover_disputes;
CREATE POLICY boarding_handover_disputes_deny_direct ON public.boarding_handover_disputes
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS boarding_handovers_deny_direct ON public.boarding_handovers;
CREATE POLICY boarding_handovers_deny_direct ON public.boarding_handovers
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_recipient_authorizations FROM anon, authenticated;
REVOKE ALL ON public.boarding_handover_disputes FROM anon, authenticated;
REVOKE ALL ON public.boarding_handovers FROM anon, authenticated;

COMMIT;
