-- Match the persisted offline/idempotency key to the published API contract.
-- CreateMessageDto accepts clientMessageId values through 255 characters, but
-- the current database column is varchar(64), so otherwise-valid queued sends
-- fail only after reaching PostgreSQL.

BEGIN;

ALTER TABLE public.conversation_messages
  ALTER COLUMN client_message_id TYPE varchar(255);

COMMENT ON COLUMN public.conversation_messages.client_message_id IS
  'Client-generated idempotency key (maximum 255 characters, matching the API DTO).';

COMMIT;
