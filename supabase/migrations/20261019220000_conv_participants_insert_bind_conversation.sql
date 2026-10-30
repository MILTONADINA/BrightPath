-- SUPERSEDED by 20261026160900, which recreates these INSERT policies TO authenticated
-- (this file created them FOR INSERT TO public). Kept unchanged as migration history.
-- conv_participants_insert (20261018040200) bound only the row's own tenant_id:
-- a signed-in caller could insert a participant row for themselves into ANY
-- conversation, including another tenant's, because conversation_id was never
-- checked. A new participant row may now be added only by someone who is already
-- an active participant of that conversation, and only inside the caller's own
-- tenant. The first participant of a conversation is created by the backend
-- (service_role), which is unaffected.

DROP POLICY IF EXISTS conv_participants_insert ON public.conversation_participants;
CREATE POLICY conv_participants_insert ON public.conversation_participants
  FOR INSERT TO public
  WITH CHECK (
    app_private.is_active_conversation_participant(conversation_id)
    AND (tenant_id = public.get_user_tenant_id())
  );
