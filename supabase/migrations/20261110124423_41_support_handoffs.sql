-- BPA-UX-JOURNEYS (feature 41 FR-013): durable manual-support handoffs.
--
-- Expand-only and reversible: a rollback drops the two new tables and their
-- append-only trigger function; no existing column is changed or removed.
-- Nothing here enables an operation: the handoff routes stay denied by the
-- release guard in production and by deny-by-default capability grants
-- (OWNER-GRANT-001) everywhere until a signed profile and grant source exist.
--
-- Scope: both tables carry tenant_id and the ADR-006 leaf organization_id with
-- composite same-scope foreign keys; a NULL organization_id is never a
-- wildcard. RLS is enabled with an explicit deny-direct policy for anon and
-- authenticated: the backend (service_role, which bypasses RLS) is the only
-- reader/writer and predicates tenant + school explicitly.
--
-- Data minimisation: opaque references only; no free-text PII, amount,
-- approval or custody column exists.

BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS idx_organizations_tenant_org_identity
  ON public.organizations (tenant_id, id);

CREATE TABLE public.support_handoffs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  opened_by UUID NOT NULL,
  subject_kind VARCHAR(40) NOT NULL,
  subject_ref VARCHAR(120) NOT NULL,
  minimum_data_ref VARCHAR(200) NOT NULL,
  state VARCHAR(16) NOT NULL DEFAULT 'OPEN',
  intent_id UUID NOT NULL,
  request_digest VARCHAR(64) NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reconciled_at TIMESTAMPTZ,
  reconciled_by UUID,
  reconciliation_ref VARCHAR(200),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT support_handoffs_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT support_handoffs_organization_fkey
    FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id) ON DELETE NO ACTION,
  CONSTRAINT support_handoffs_state_check
    CHECK (state IN ('OPEN', 'IN_PROGRESS', 'RECONCILED', 'CLOSED')),
  CONSTRAINT support_handoffs_subject_kind_check
    CHECK (subject_kind IN ('payment_query', 'attendance_query', 'grade_query',
      'account_access', 'record_correction_request', 'other')),
  CONSTRAINT support_handoffs_opaque_refs_check
    CHECK (subject_ref ~ '^[A-Za-z0-9._:-]+$'
      AND minimum_data_ref ~ '^[A-Za-z0-9._:-]+$'),
  CONSTRAINT support_handoffs_version_check CHECK (version >= 1),
  CONSTRAINT support_handoffs_reconciled_check
    CHECK ((state = 'RECONCILED') = (reconciled_at IS NOT NULL)
      OR state = 'CLOSED'),
  CONSTRAINT support_handoffs_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT support_handoffs_scope_key UNIQUE (tenant_id, organization_id, id)
);
CREATE INDEX support_handoffs_scope_state_idx
  ON public.support_handoffs (tenant_id, organization_id, state, id);

CREATE TABLE public.support_handoff_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  organization_id UUID NOT NULL,
  handoff_id UUID NOT NULL,
  from_state VARCHAR(16),
  to_state VARCHAR(16) NOT NULL,
  actor_id UUID NOT NULL,
  reason VARCHAR(200),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT support_handoff_events_tenant_fkey FOREIGN KEY (tenant_id)
    REFERENCES public.tenants(id) ON DELETE CASCADE,
  CONSTRAINT support_handoff_events_handoff_fkey
    FOREIGN KEY (tenant_id, organization_id, handoff_id)
    REFERENCES public.support_handoffs(tenant_id, organization_id, id)
    ON DELETE NO ACTION,
  CONSTRAINT support_handoff_events_to_state_check
    CHECK (to_state IN ('OPEN', 'IN_PROGRESS', 'RECONCILED', 'CLOSED'))
);
CREATE INDEX support_handoff_events_handoff_idx
  ON public.support_handoff_events (tenant_id, organization_id, handoff_id, occurred_at);

-- Append-only: an event row is never updated, deleted or truncated.
CREATE OR REPLACE FUNCTION public.support_handoff_events_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  RAISE EXCEPTION 'support_handoff_events is append-only';
END;
$$;

DROP TRIGGER IF EXISTS support_handoff_events_no_update_delete ON public.support_handoff_events;
CREATE TRIGGER support_handoff_events_no_update_delete
  BEFORE UPDATE OR DELETE ON public.support_handoff_events
  FOR EACH ROW EXECUTE FUNCTION public.support_handoff_events_append_only();

DROP TRIGGER IF EXISTS support_handoff_events_no_truncate ON public.support_handoff_events;
CREATE TRIGGER support_handoff_events_no_truncate
  BEFORE TRUNCATE ON public.support_handoff_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.support_handoff_events_append_only();

REVOKE ALL ON public.support_handoffs FROM anon, authenticated;
REVOKE ALL ON public.support_handoff_events FROM anon, authenticated;

ALTER TABLE public.support_handoffs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_handoffs_deny_direct ON public.support_handoffs;
CREATE POLICY support_handoffs_deny_direct ON public.support_handoffs
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.support_handoff_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS support_handoff_events_deny_direct ON public.support_handoff_events;
CREATE POLICY support_handoff_events_deny_direct ON public.support_handoff_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
