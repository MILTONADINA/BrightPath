-- Migration: drop 6 more duplicate indexes flagged by Supabase advisor.
--
-- All six pairs have the same column tuple but the longer name has a
-- redundant `_id` suffix. The shorter name matches project convention
-- (`idx_<table>_<column>`), so drop the `_id`-suffixed variant.
--
-- Already addressed in 20260504190000:
--   idx_message_recipients_tenant_id (the prototypical case)
--
-- Remaining six (this migration):
--   alumni_employment             — _tenant / _tenant_id
--   alumni_event_registrations    — _tenant / _tenant_id
--   conversation_messages         — sender / sender_id
--   conversation_messages         — tenant / tenant_id
--   conversation_participants     — tenant / tenant_id
--   conversation_participants     — user / user_id

BEGIN;

DROP INDEX IF EXISTS public.idx_alumni_employment_tenant_id;
DROP INDEX IF EXISTS public.idx_alumni_event_registrations_tenant_id;
DROP INDEX IF EXISTS public.idx_conversation_messages_sender_id;
DROP INDEX IF EXISTS public.idx_conversation_messages_tenant_id;
DROP INDEX IF EXISTS public.idx_conversation_participants_tenant_id;
DROP INDEX IF EXISTS public.idx_conversation_participants_user_id;

COMMIT;
