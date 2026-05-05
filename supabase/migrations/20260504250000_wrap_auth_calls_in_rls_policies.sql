-- Migration: wrap `auth.uid()` and `current_setting()` calls in RLS
--            policies inside `(SELECT ...)` so Postgres evaluates
--            them once per query, not once per row.
--
-- Background: Supabase's database advisor flagged 18 RLS policies
-- across conversations, conversation_messages, conversation_participants,
-- message_read_receipts, and webhook_logs that re-evaluate auth.uid()
-- per row. At scale this is the difference between O(1) and O(rows)
-- function calls per query.
--
-- The fix is mechanical: every `auth.uid()` becomes `(SELECT auth.uid())`,
-- every `current_setting('request.jwt.claims', true)` becomes
-- `(SELECT current_setting('request.jwt.claims', true))`.
-- The wrapped expression evaluates once per query, then the result
-- is constant-folded into the per-row predicate.
--
-- Note: verification_codes_*_own policies already use
-- `(SELECT (auth.jwt() ->> 'email'))` and aren't included here.
-- The advisor's regex flagged them as a false positive on the
-- inner `auth.jwt()`, but the SELECT wrapper is already in place.

BEGIN;

-- =========================================================================
-- conversations
-- =========================================================================

DROP POLICY IF EXISTS conversations_insert_auth ON public.conversations;
CREATE POLICY conversations_insert_auth ON public.conversations
  FOR INSERT TO public
  WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL) AND (tenant_id IS NOT NULL)
  );

DROP POLICY IF EXISTS conversations_select_participant ON public.conversations;
CREATE POLICY conversations_select_participant ON public.conversations
  FOR SELECT TO public
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
       WHERE cp.conversation_id = conversations.id
         AND cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conversations_update_participant ON public.conversations;
CREATE POLICY conversations_update_participant ON public.conversations
  FOR UPDATE TO public
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
       WHERE cp.conversation_id = conversations.id
         AND cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conversations_service_role ON public.conversations;
CREATE POLICY conversations_service_role ON public.conversations
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

-- =========================================================================
-- conversation_messages
-- =========================================================================

DROP POLICY IF EXISTS conv_messages_insert ON public.conversation_messages;
CREATE POLICY conv_messages_insert ON public.conversation_messages
  FOR INSERT TO public
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM conversation_participants cp
       WHERE cp.conversation_id = conversation_messages.conversation_id
         AND cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conv_messages_select ON public.conversation_messages;
CREATE POLICY conv_messages_select ON public.conversation_messages
  FOR SELECT TO public
  USING (
    EXISTS (
      SELECT 1 FROM conversation_participants cp
       WHERE cp.conversation_id = conversation_messages.conversation_id
         AND cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conv_messages_update_own ON public.conversation_messages;
CREATE POLICY conv_messages_update_own ON public.conversation_messages
  FOR UPDATE TO public
  USING (sender_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS conv_messages_service_role ON public.conversation_messages;
CREATE POLICY conv_messages_service_role ON public.conversation_messages
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

-- =========================================================================
-- conversation_participants
-- =========================================================================

DROP POLICY IF EXISTS conv_participants_insert ON public.conversation_participants;
CREATE POLICY conv_participants_insert ON public.conversation_participants
  FOR INSERT TO public
  WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL) AND (tenant_id IS NOT NULL)
  );

DROP POLICY IF EXISTS conv_participants_select ON public.conversation_participants;
CREATE POLICY conv_participants_select ON public.conversation_participants
  FOR SELECT TO public
  USING (
    conversation_id IN (
      SELECT cp.conversation_id FROM conversation_participants cp
       WHERE cp.user_id = (SELECT auth.uid())
         AND cp.left_at IS NULL
    )
  );

DROP POLICY IF EXISTS conv_participants_update_self ON public.conversation_participants;
CREATE POLICY conv_participants_update_self ON public.conversation_participants
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS conv_participants_service_role ON public.conversation_participants;
CREATE POLICY conv_participants_service_role ON public.conversation_participants
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

-- =========================================================================
-- message_read_receipts
-- =========================================================================

DROP POLICY IF EXISTS msg_read_receipts_insert_own ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_insert_own ON public.message_read_receipts
  FOR INSERT TO public
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS msg_read_receipts_select_own ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_select_own ON public.message_read_receipts
  FOR SELECT TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS msg_read_receipts_update_own ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_update_own ON public.message_read_receipts
  FOR UPDATE TO public
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS msg_read_receipts_service_role ON public.message_read_receipts;
CREATE POLICY msg_read_receipts_service_role ON public.message_read_receipts
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

-- =========================================================================
-- webhook_logs
-- =========================================================================

DROP POLICY IF EXISTS webhook_logs_select_tenant ON public.webhook_logs;
CREATE POLICY webhook_logs_select_tenant ON public.webhook_logs
  FOR SELECT TO public
  USING (
    tenant_id IN (
      SELECT p.tenant_id FROM profiles p WHERE p.id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS webhook_logs_service_role ON public.webhook_logs;
CREATE POLICY webhook_logs_service_role ON public.webhook_logs
  FOR ALL TO public
  USING (
    ((SELECT current_setting('request.jwt.claims', true))::json ->> 'role') = 'service_role'
  );

COMMIT;
