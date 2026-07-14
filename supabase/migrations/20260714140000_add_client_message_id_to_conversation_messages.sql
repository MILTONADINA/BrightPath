-- Offline-send idempotency for chat messages (round-12 finding).
--
-- A chat message composed offline is queued as op message_<clientMessageId>.
-- On reconnect the foreground 30s drain and the 15-min WorkManager background
-- isolate can BOTH replay that op at the same moment; each re-POSTs the send
-- with the same device-generated clientMessageId. The backend dedup was a
-- non-atomic read-then-create (findFirst on the attachments JSON, outside the
-- create's transaction), so two concurrent replays both passed the check and
-- inserted two rows — the recipient saw the message twice.
--
-- Fix: a real client_message_id column + a PARTIAL unique index. The 2nd
-- concurrent insert now hits this constraint (P2002); the service catches it and
-- returns the already-persisted row, so the send is exactly-once. The index is
-- PARTIAL (WHERE client_message_id IS NOT NULL) so legacy rows / server-composed
-- messages without an idempotency key are unaffected. Prisma cannot express a
-- partial-WHERE unique, so it lives here (schema.prisma declares only the column).

ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS client_message_id varchar(64);

CREATE UNIQUE INDEX IF NOT EXISTS uq_conversation_messages_client_msg_id
  ON public.conversation_messages (conversation_id, sender_id, client_message_id)
  WHERE client_message_id IS NOT NULL;
