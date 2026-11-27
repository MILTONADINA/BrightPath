-- BP-BOARDING-WELFARE-001 (US-06.9 / FR-009): a confidential welfare support
-- event for a purpose-limited professional audience. Recording support grants
-- no disciplinary or clinical authority, and escalation is a separate operation.
--
-- Expand-only, new table. Tenant-scoped: tenant_id plus the leaf organization_id,
-- RLS enabled, deny-all for client roles. The backend (service_role, which
-- bypasses RLS) is the only reader and writer and predicates tenant and school
-- explicitly. The dormitory dashboard never reads this table (FR-001, FR-009).

BEGIN;

CREATE TABLE IF NOT EXISTS public.boarding_welfare_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  intent_id UUID NOT NULL,
  category VARCHAR(40) NOT NULL,
  detail VARCHAR(2000) NOT NULL,
  escalation_status VARCHAR(24) NOT NULL DEFAULT 'NOT_ESCALATED',
  grants_authority BOOLEAN NOT NULL DEFAULT false,
  recorded_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT boarding_welfare_events_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT boarding_welfare_events_category_check
    CHECK (category IN ('WELFARE_SUPPORT', 'COUNSELLING_SUPPORT', 'HEALTH_SUPPORT')),
  CONSTRAINT boarding_welfare_events_escalation_check
    CHECK (escalation_status IN ('NOT_ESCALATED')),
  CONSTRAINT boarding_welfare_events_no_authority_check
    CHECK (grants_authority = false),
  CONSTRAINT boarding_welfare_events_detail_check
    CHECK (length(btrim(detail)) > 0)
);

CREATE INDEX IF NOT EXISTS boarding_welfare_events_learner_idx
  ON public.boarding_welfare_events (tenant_id, organization_id, student_id, created_at);

ALTER TABLE public.boarding_welfare_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boarding_welfare_events_deny_direct ON public.boarding_welfare_events;
CREATE POLICY boarding_welfare_events_deny_direct ON public.boarding_welfare_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.boarding_welfare_events FROM anon, authenticated;

COMMIT;
