-- SUPERSEDED by 20261026160900, which recreates these INSERT policies TO authenticated
-- (this file created them FOR INSERT TO public). Kept unchanged as migration history.
-- The INSERT policies on conversations and conversation_participants only
-- required `auth.uid() IS NOT NULL AND tenant_id IS NOT NULL`: any signed-in
-- caller could write a row into any tenant. Bind the row to the caller's tenant.
-- The backend uses service_role and is unaffected.

DROP POLICY IF EXISTS conversations_insert_auth ON public.conversations;
CREATE POLICY conversations_insert_auth ON public.conversations
  FOR INSERT TO public
  WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL) AND (tenant_id = public.get_user_tenant_id())
  );

DROP POLICY IF EXISTS conv_participants_insert ON public.conversation_participants;
CREATE POLICY conv_participants_insert ON public.conversation_participants
  FOR INSERT TO public
  WITH CHECK (
    ((SELECT auth.uid()) IS NOT NULL) AND (tenant_id = public.get_user_tenant_id())
  );
