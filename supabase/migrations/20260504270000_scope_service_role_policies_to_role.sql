-- Migration: scope `*_service_role` policies to the `service_role` role.
--
-- Background
-- ----------
-- Five tables (conversations, conversation_messages,
-- conversation_participants, message_read_receipts, webhook_logs) carry
-- a `_service_role` policy that:
--    polcmd   = '*'   (ALL commands)
--    polroles = '{-}' (PUBLIC — every role)
--    USING    = (current_setting('request.jwt.claims') ->> 'role') = 'service_role'
--
-- The USING clause filters at runtime so only sessions with a
-- service_role JWT actually see anything, but the planner records the
-- policy as attached to PUBLIC. The advisor therefore counts it as
-- "another permissive SELECT/INSERT/UPDATE/DELETE policy" for every
-- non-service role (anon, authenticated, dashboard_user, …) — adding
-- 5 × 4 commands × 6 roles = 120 multiple_permissive warnings.
--
-- Fix: re-create each policy with `TO service_role` and the simpler
-- `USING (true)`. Effective behavior is identical (only service_role
-- sessions ever match), but the planner now skips the policy for
-- every other role, which removes the warnings.
--
-- Note: Prisma reaches Postgres on a BYPASSRLS connection (see
-- `prisma/schema.prisma`'s shadow + direct URLs), so backend traffic
-- is unaffected either way. This is purely a metadata cleanup with
-- a small planning-cost win for direct PostgREST callers.

BEGIN;

-- conversations
DROP POLICY IF EXISTS conversations_service_role ON public.conversations;
CREATE POLICY conversations_service_role
  ON public.conversations
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- conversation_messages
DROP POLICY IF EXISTS conv_messages_service_role ON public.conversation_messages;
CREATE POLICY conv_messages_service_role
  ON public.conversation_messages
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- conversation_participants
DROP POLICY IF EXISTS conv_participants_service_role ON public.conversation_participants;
CREATE POLICY conv_participants_service_role
  ON public.conversation_participants
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- message_read_receipts
DROP POLICY IF EXISTS msg_read_receipts_service_role ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_service_role
  ON public.message_read_receipts
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- webhook_logs
DROP POLICY IF EXISTS webhook_logs_service_role ON public.webhook_logs;
CREATE POLICY webhook_logs_service_role
  ON public.webhook_logs
  AS PERMISSIVE
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

COMMIT;
