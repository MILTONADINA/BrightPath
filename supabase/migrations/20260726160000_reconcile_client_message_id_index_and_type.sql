-- Reconcile conversation_messages.client_message_id with schema.prisma.
--
-- Two findings, both caused by the same thing: 20260714140000 re-did work that
-- 20260323000001_messaging_tables.sql had ALREADY done in March, and because both
-- statements used IF NOT EXISTS neither errored, so the redundancy was silent.
--
-- 1) DUPLICATE UNIQUE INDEX. March created
--      idx_conv_messages_client_msg_id
--    and July created
--      uq_conversation_messages_client_msg_id
--    over the identical expression — (conversation_id, sender_id, client_message_id)
--    WHERE client_message_id IS NOT NULL — both UNIQUE, neither backing a
--    constraint (verified with pg_get_indexdef). The July name is dropped and the
--    ORIGINAL March name kept, matching the convention used for the other duplicate
--    pairs in 20260726140000_drop_duplicate_indexes_v3.sql. Exactly-once send
--    behaviour is unchanged: an equivalent UNIQUE index remains in force
--    throughout, so the P2002 the service catches still fires.
--
-- 2) COLUMN TYPE DRIFT. March created the column as `text`. July's
--    `ADD COLUMN IF NOT EXISTS client_message_id varchar(64)` was therefore a
--    NO-OP, leaving the live column unbounded `text` while
--    backend/prisma/schema.prisma:1367 declares `String? @db.VarChar(64)`. The
--    model and the database disagreed on the length constraint, which would
--    surface as drift on the next `prisma db pull` and lets a client persist an
--    over-long idempotency key the code does not expect.
--
--    The narrowing is safe here: the device-generated key is a UUID-length string,
--    and public.conversation_messages currently holds 0 rows, so no value can be
--    truncated. Postgres validates existing rows on the ALTER, so if this ever runs
--    against data containing a >64-char key it FAILS rather than truncating.

DROP INDEX IF EXISTS public.uq_conversation_messages_client_msg_id;

ALTER TABLE public.conversation_messages
  ALTER COLUMN client_message_id TYPE varchar(64);
