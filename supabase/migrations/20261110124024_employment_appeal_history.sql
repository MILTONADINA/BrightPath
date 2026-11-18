-- BP-EMPLOYMENT-APPEAL-001 (feature-16 FR-002).
--
-- employment_appeal_events: an append-only, versioned history of each appeal. Version 1
-- is the receipt and snapshots the appealed decision (type, effective date and policy
-- version); later versions record the resolution and any restoration. Every event has
-- its own client intent id, so a replay returns the stored event and never writes
-- a second one. Snapshots carry no evidence or allegation text (FR-023).
-- Backend-only (service_role bypasses RLS); client roles are denied by default.
BEGIN;

CREATE TABLE IF NOT EXISTS public.employment_appeal_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  appeal_id uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no >= 1),
  event_kind text NOT NULL CHECK (event_kind IN ('received', 'resolved', 'restored')),
  intent_id uuid NOT NULL,
  actor_user_id uuid NOT NULL,
  snapshot jsonb NOT NULL CHECK (jsonb_typeof(snapshot) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_appeal_events_version_key UNIQUE (appeal_id, version_no),
  CONSTRAINT employment_appeal_events_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_appeal_events_appeal_tenant_fk FOREIGN KEY (appeal_id, tenant_id)
    REFERENCES public.employment_appeals (id, tenant_id) ON DELETE RESTRICT,
  -- The first version is always the receipt; resolution and restoration follow it.
  CONSTRAINT employment_appeal_events_receipt_first CHECK (
    (version_no = 1) = (event_kind = 'received')
  )
);

CREATE INDEX IF NOT EXISTS idx_employment_appeal_events_appeal
  ON public.employment_appeal_events (tenant_id, appeal_id, version_no);

DROP TRIGGER IF EXISTS employment_appeal_events_append_only ON public.employment_appeal_events;
CREATE TRIGGER employment_appeal_events_append_only
  BEFORE UPDATE OR DELETE ON public.employment_appeal_events
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_appeal_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_appeal_events_deny_direct ON public.employment_appeal_events;
CREATE POLICY employment_appeal_events_deny_direct ON public.employment_appeal_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
