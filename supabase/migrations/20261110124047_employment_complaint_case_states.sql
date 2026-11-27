-- BP-EMPLOYMENT-GRIEVANCE-001 (feature-16 FR-010, FR-021, US-16.1).
--
-- employment_complaint_events: the distinct, append-only case states of one protected
-- complaint. Each event records exactly one state advance (routed, investigation_opened,
-- decision_recorded, appeal_opened) by one actor, and each state can occur at most once
-- per complaint. The complaint row itself is never updated, so intake history stays
-- intact. Events carry opaque references only (no allegation or evidence text, FR-023).
-- Nothing here creates a finding, sanction or external notification. Backend-only:
-- client roles are denied by default (service_role bypasses RLS, so the service adds
-- explicit tenant and school predicates).
BEGIN;

CREATE TABLE IF NOT EXISTS public.employment_complaint_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  complaint_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  event_kind text NOT NULL CHECK (
    event_kind IN ('routed', 'investigation_opened', 'decision_recorded', 'appeal_opened')
  ),
  actor_user_id uuid NOT NULL,
  reviewer_staff_id uuid NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_complaint_events_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT employment_complaint_events_state_key UNIQUE (tenant_id, complaint_id, event_kind),
  CONSTRAINT employment_complaint_events_complaint_fk FOREIGN KEY (complaint_id, tenant_id)
    REFERENCES public.employment_complaints (id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_employment_complaint_events_case
  ON public.employment_complaint_events (tenant_id, complaint_id, created_at);

DROP TRIGGER IF EXISTS employment_complaint_events_append_only ON public.employment_complaint_events;
CREATE TRIGGER employment_complaint_events_append_only
  BEFORE UPDATE OR DELETE ON public.employment_complaint_events
  FOR EACH ROW EXECUTE FUNCTION public.employment_protected_append_only();

ALTER TABLE public.employment_complaint_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS employment_complaint_events_deny_direct ON public.employment_complaint_events;
CREATE POLICY employment_complaint_events_deny_direct ON public.employment_complaint_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
