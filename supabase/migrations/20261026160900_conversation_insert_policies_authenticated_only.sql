-- Supersedes the INSERT policies from 20261018040200 and 20261019220000, which
-- were created FOR INSERT TO public and are therefore also evaluated for anon.
-- (20261018040200's header still says "any signed-in caller": that describes the
-- pre-fix state; the bound policies are the ones below.)
--
-- * Role: both policies now apply to `authenticated` only.
-- * conversations: the row must also be stamped with the caller as created_by,
--   so a caller cannot author a conversation in someone else's name.
-- * conversation_participants: unchanged predicate (active participant of that
--   conversation, inside the caller's tenant); the added user_id/role values are
--   not constrained here and remain a product decision.
-- * Atomic: DROP and CREATE commit together, so a failure cannot leave a table
--   with no INSERT policy.
-- Both tables currently have no INSERT grant for browser roles
-- (20260822132000), so this is defence in depth; the backend uses service_role.
BEGIN;

DROP POLICY IF EXISTS conversations_insert_auth ON public.conversations;
CREATE POLICY conversations_insert_auth ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL)
    AND (tenant_id = public.get_user_tenant_id())
    AND (created_by = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS conv_participants_insert ON public.conversation_participants;
CREATE POLICY conv_participants_insert ON public.conversation_participants
  FOR INSERT TO authenticated
  WITH CHECK (
    app_private.is_active_conversation_participant(conversation_id)
    AND (tenant_id = public.get_user_tenant_id())
  );

COMMIT;
