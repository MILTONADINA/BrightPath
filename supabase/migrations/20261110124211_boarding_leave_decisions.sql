-- BP-BOARDING-LEAVE-APPROVE-001 / BP-BOARDING-LEAVE-APPROVE-AC-001 (US-06.5 / FR-005):
-- leave decisions are an append-only history of versions. Every decision,
-- appeal and correction writes a new version; the original version is never
-- edited, so the rejection or approval it recorded stays retained.
--   * kind DECISION: a human approve/reject of a pending request.
--   * kind APPEAL / CORRECTION: a reopen for fresh review, linked to the
--     version it supersedes (prior_decided_by = that version's decider).
--     The original decider is refused as the decider of that review.
--   * base_version is the version the caller saw; a mismatch is STALE_VERSION
--     (enforced by the unique (tenant_id, leave_id, version) key).
--
-- Expand-only, new table. Tenant scoped: tenant_id, RLS enabled, deny-all for
-- client roles. Writes go through NestJS only (service_role bypasses RLS, so
-- every backend query is scoped explicitly).

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_leave_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  leave_id UUID NOT NULL REFERENCES public.exeat_requests(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  kind VARCHAR(20) NOT NULL,
  outcome VARCHAR(20) NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  decided_by UUID NOT NULL,
  base_version INTEGER,
  prior_decided_by UUID,
  intent_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_leave_decisions_version_check CHECK (version > 0),
  CONSTRAINT boarding_leave_decisions_kind_check
    CHECK (kind IN ('DECISION', 'APPEAL', 'CORRECTION')),
  CONSTRAINT boarding_leave_decisions_outcome_check
    CHECK (outcome IN ('APPROVED', 'REJECTED', 'PENDING_REVIEW')),
  CONSTRAINT boarding_leave_decisions_version_key
    UNIQUE (tenant_id, leave_id, version),
  CONSTRAINT boarding_leave_decisions_intent_key
    UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS boarding_leave_decisions_leave_idx
  ON public.boarding_leave_decisions (tenant_id, leave_id, version DESC);

ALTER TABLE public.boarding_leave_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_leave_decisions_deny_direct ON public.boarding_leave_decisions;
CREATE POLICY boarding_leave_decisions_deny_direct ON public.boarding_leave_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_leave_decisions FROM anon, authenticated;

COMMIT;
