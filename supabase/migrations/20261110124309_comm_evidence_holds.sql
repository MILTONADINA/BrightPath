-- BP-COMMS-EVIDENCE-PRESERVE-001 / BP-COMMS-EVIDENCE-PRESERVE-AC-001 (features/feature-09 FR-004).
-- A separately authorized safeguarding or dispute hold copies the message content as it
-- stood when the hold was placed. The snapshot is append-only, so a later edit or retraction
-- of the live message (conversation_messages) cannot destroy or alter held evidence.
-- Every hold states its expiry explicitly: either an open-ended legal hold (no hold_until)
-- or a time-limited hold with hold_until. Client roles get no direct access; the NestJS
-- backend (service_role) predicates every query on tenant.
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_evidence_holds (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conversation_id   uuid NOT NULL,
  message_id        uuid NOT NULL,
  purpose           text NOT NULL CHECK (purpose IN ('safeguarding', 'dispute')),
  hold_kind         text NOT NULL CHECK (hold_kind IN ('legal_hold', 'time_limited')),
  hold_until        timestamptz NULL,
  placed_by         uuid NOT NULL,
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL CHECK (char_length(request_digest) = 64),
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_evidence_holds_expiry_explicit CHECK (
    (hold_kind = 'legal_hold' AND hold_until IS NULL)
    OR (hold_kind = 'time_limited' AND hold_until IS NOT NULL)
  ),
  CONSTRAINT comm_evidence_holds_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS comm_evidence_holds_message_idx
  ON public.comm_evidence_holds (tenant_id, message_id);

CREATE TABLE IF NOT EXISTS public.comm_evidence_snapshots (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  hold_id           uuid NOT NULL REFERENCES public.comm_evidence_holds(id) ON DELETE RESTRICT,
  conversation_id   uuid NOT NULL,
  message_id        uuid NOT NULL,
  sender_id         uuid NOT NULL,
  content           text NOT NULL,
  content_digest    text NOT NULL CHECK (char_length(content_digest) = 64),
  captured_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_evidence_snapshots_hold_key UNIQUE (hold_id)
);

CREATE INDEX IF NOT EXISTS comm_evidence_snapshots_message_idx
  ON public.comm_evidence_snapshots (tenant_id, message_id);

-- Append-only: neither a snapshot nor a hold may be updated or deleted.
CREATE OR REPLACE FUNCTION public.comm_evidence_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'comm evidence rows are append-only';
END;
$$;

DROP TRIGGER IF EXISTS comm_evidence_holds_append_only ON public.comm_evidence_holds;
CREATE TRIGGER comm_evidence_holds_append_only
  BEFORE UPDATE OR DELETE ON public.comm_evidence_holds
  FOR EACH ROW EXECUTE FUNCTION public.comm_evidence_append_only();

DROP TRIGGER IF EXISTS comm_evidence_snapshots_append_only ON public.comm_evidence_snapshots;
CREATE TRIGGER comm_evidence_snapshots_append_only
  BEFORE UPDATE OR DELETE ON public.comm_evidence_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.comm_evidence_append_only();

ALTER TABLE public.comm_evidence_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comm_evidence_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_evidence_holds_deny_direct ON public.comm_evidence_holds;
CREATE POLICY comm_evidence_holds_deny_direct ON public.comm_evidence_holds
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

DROP POLICY IF EXISTS comm_evidence_snapshots_deny_direct ON public.comm_evidence_snapshots;
CREATE POLICY comm_evidence_snapshots_deny_direct ON public.comm_evidence_snapshots
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
