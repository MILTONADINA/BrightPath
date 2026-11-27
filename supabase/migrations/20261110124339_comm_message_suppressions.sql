-- BP-COMMS-BLOCK-001 / BP-COMMS-BLOCK-AC-001 (features/feature-09 FR-001, US-09.1).
-- A block stops new delivery to the blocking party without refusing a shared group's
-- send: the message is stored once, and each recipient who blocks the sender (or is
-- blocked by them) gets one suppression row. A suppressed recipient is not notified
-- and the message is excluded from their reads. The row is the per-recipient
-- suppression outcome; nobody gains a moderation right from it. Written by the send
-- service in the same transaction as the message.
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_message_suppressions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  message_id      uuid NOT NULL REFERENCES public.conversation_messages(id) ON DELETE CASCADE,
  recipient_id    uuid NOT NULL,
  reason          text NOT NULL CHECK (reason IN ('blocked')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_message_suppressions_message_recipient_key UNIQUE (message_id, recipient_id)
);

CREATE INDEX IF NOT EXISTS comm_message_suppressions_recipient_idx
  ON public.comm_message_suppressions (tenant_id, recipient_id, conversation_id);

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant.
ALTER TABLE public.comm_message_suppressions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_message_suppressions_deny_direct ON public.comm_message_suppressions;
CREATE POLICY comm_message_suppressions_deny_direct ON public.comm_message_suppressions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
