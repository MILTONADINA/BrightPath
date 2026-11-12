-- Feature 34 (BPA-SESSION-CUSTODY): control-plane audit events for custody
-- evidence (spec Security "Audit events" and Observability, BP-AUDIT-ATOMICITY-001).
--
-- session_custody_audit_events records, for every custody evidence receipt the
-- operator path writes, one audit event: custody verdict computed, parameter
-- comparison, legacy inventory run or legacy quarantine/removal rehearsal. Each
-- row carries the actor, the time and the receipt digest plus counts/booleans
-- only (facts); never a value. It is written in the SAME transaction as the
-- receipt it describes (custody-evidence-receipt.service.ts).
--
-- Why a new table: every existing audit sink (audit_logs, security_audit_log,
-- security_audit_events) has tenant_id NOT NULL, and custody evidence is
-- platform-level control-plane data that is never tenant-keyed (spec Data
-- Ownership). Closed catalogue class: PLATFORM_CONTROL_PLANE, no tenant_id,
-- server-derived scope (the platform), written only by the backend operator
-- path (service_role). RLS is enabled with a deny-direct policy for
-- anon/authenticated, every client grant is revoked, and the existing
-- append-only trigger function rejects UPDATE/DELETE.
BEGIN;

CREATE TABLE IF NOT EXISTS public.session_custody_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type varchar(40) NOT NULL,
  actor_id uuid NOT NULL,
  receipt_id uuid NOT NULL REFERENCES public.custody_evidence_receipts (id),
  receipt_digest varchar(80) NOT NULL,
  facts jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT session_custody_audit_events_receipt_event_key
    UNIQUE (receipt_id, event_type),
  CONSTRAINT session_custody_audit_events_type_check CHECK (
    event_type IN (
      'CUSTODY_VERDICT_COMPUTED',
      'PARAMETER_COMPARISON',
      'LEGACY_INVENTORY_RUN',
      'LEGACY_REHEARSAL'
    )
  ),
  CONSTRAINT session_custody_audit_events_digest_format
    CHECK (receipt_digest ~ '^sha256:[0-9a-f]{64}$'),
  CONSTRAINT session_custody_audit_events_facts_shape
    CHECK (jsonb_typeof(facts) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_session_custody_audit_events_type_created
  ON public.session_custody_audit_events (event_type, created_at DESC);

DROP TRIGGER IF EXISTS session_custody_audit_events_immutable
  ON public.session_custody_audit_events;
CREATE TRIGGER session_custody_audit_events_immutable
BEFORE UPDATE OR DELETE ON public.session_custody_audit_events
FOR EACH ROW EXECUTE FUNCTION public.bpa_session_custody_reject_change();

REVOKE ALL ON TABLE public.session_custody_audit_events FROM PUBLIC, anon, authenticated;

ALTER TABLE public.session_custody_audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS session_custody_audit_events_deny_direct
  ON public.session_custody_audit_events;
CREATE POLICY session_custody_audit_events_deny_direct
  ON public.session_custody_audit_events
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
