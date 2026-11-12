-- BPB-RESEARCH-SUPERVISION FR-007 / US-77.4 / FR-001 - ethics suspension and the
-- ETHICS_APPROVE capability.
--
-- Expand-only, and it does not edit an existing migration.
--
-- 1. Suspension. research_ethics_approvals.state gains 'suspended'. A suspension,
--    a reinstatement and a revocation each record their own instant
--    (state_changed_at) and replay key (state_intent_id). The previous checks tied
--    state_changed_at and state_intent_id to state = 'active', which cannot hold
--    once an approval is reinstated, so they are replaced by one rule: the instant
--    and the intent of the most recent transition are set together (both NULL
--    only before any transition). Reinstatement is a service rule (only from
--    'suspended'); revocation stays terminal.
--
-- 2. ETHICS_APPROVE. research_capability_grants holds the atomic research
--    capabilities an actor has been granted, per tenant and school, effective
--    dated. No API route writes this table: ETHICS_APPROVE is deny-by-default and
--    rows are inserted only by an owner-recorded process (OWNER-GRANT-001).
--    An empty table refuses every ethics approval write.
--
-- RLS is enabled. anon and authenticated are revoked and denied by policy; the
-- backend (service_role) predicates tenant, school and user explicitly.

BEGIN;

ALTER TABLE public.research_ethics_approvals
  DROP CONSTRAINT research_ethics_approvals_state_check;
ALTER TABLE public.research_ethics_approvals
  ADD CONSTRAINT research_ethics_approvals_state_check
    CHECK (state IN ('active', 'suspended', 'revoked'));

ALTER TABLE public.research_ethics_approvals
  DROP CONSTRAINT research_ethics_approvals_state_change_check;
ALTER TABLE public.research_ethics_approvals
  DROP CONSTRAINT research_ethics_approvals_state_intent_check;
ALTER TABLE public.research_ethics_approvals
  ADD CONSTRAINT research_ethics_approvals_transition_check
    CHECK ((state_changed_at IS NULL) = (state_intent_id IS NULL));

CREATE TABLE public.research_capability_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  user_id UUID NOT NULL,
  capability TEXT NOT NULL,
  valid_from TIMESTAMPTZ NOT NULL,
  valid_to TIMESTAMPTZ NULL,
  recorded_by TEXT NOT NULL,
  revoked_at TIMESTAMPTZ NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT research_capability_grants_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT research_capability_grants_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT research_capability_grants_capability_check
    CHECK (capability IN ('research.ethics.approve')),
  CONSTRAINT research_capability_grants_window_check
    CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT research_capability_grants_recorded_by_check
    CHECK (length(recorded_by) > 0)
);

CREATE INDEX research_capability_grants_holder_idx
  ON public.research_capability_grants (tenant_id, user_id, capability);

ALTER TABLE public.research_capability_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.research_capability_grants FROM anon, authenticated;

CREATE POLICY research_capability_grants_deny_direct ON public.research_capability_grants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
