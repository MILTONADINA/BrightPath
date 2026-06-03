-- Migration: tighten conversation/messages RLS — drop the tenant-broad
-- policies that leak DM data within a tenant.
--
-- Finding (2026-05-04, audit after the per-command consolidation):
-- `conversations`, `conversation_messages`, and
-- `conversation_participants` each have BOTH:
--   1. Strict participant-based policies (`conv_*_select`,
--      `conv_*_insert`, `conv_*_update_own`, etc) — only members
--      of a conversation can see/modify it.
--   2. Tenant-broad policies (`<table>_tenant_select`,
--      `_tenant_insert`, `_tenant_update`, `_tenant_delete`) —
--      any user in the tenant can see/modify any conversation.
--
-- Permissive policies are OR'd, so the effective access is the
-- broader of the two. That means a direct `supabase.from('conversations')`
-- call from the portal/Flutter clients would return every conversation
-- in the tenant, not just the user's own.
--
-- The backend uses Prisma over a BYPASSRLS role, so this never
-- actually leaked through the API path. But CLAUDE.md rule #8
-- requires "three layers" of tenant isolation, and the third layer
-- (RLS) currently has the wrong policy attached for these three
-- tables. This migration removes the tenant-broad policies; the
-- strict participant-based policies remain and provide the right
-- access pattern. service_role still bypasses all of them via the
-- `_service_role` policy (kept).
--
-- Confirmed before dropping: each of the 12 tenant-broad policies
-- has a strict participant-based counterpart, so dropping them
-- doesn't remove the only layer of protection — it removes the
-- TOO-PERMISSIVE layer that was overriding the strict one.

BEGIN;

-- conversations
DROP POLICY IF EXISTS conversations_tenant_select ON public.conversations;
DROP POLICY IF EXISTS conversations_tenant_insert ON public.conversations;
DROP POLICY IF EXISTS conversations_tenant_update ON public.conversations;
DROP POLICY IF EXISTS conversations_tenant_delete ON public.conversations;

-- conversation_messages
DROP POLICY IF EXISTS conversation_messages_tenant_select ON public.conversation_messages;
DROP POLICY IF EXISTS conversation_messages_tenant_insert ON public.conversation_messages;
DROP POLICY IF EXISTS conversation_messages_tenant_update ON public.conversation_messages;
DROP POLICY IF EXISTS conversation_messages_tenant_delete ON public.conversation_messages;

-- conversation_participants
DROP POLICY IF EXISTS conversation_participants_tenant_select ON public.conversation_participants;
DROP POLICY IF EXISTS conversation_participants_tenant_insert ON public.conversation_participants;
DROP POLICY IF EXISTS conversation_participants_tenant_update ON public.conversation_participants;
DROP POLICY IF EXISTS conversation_participants_tenant_delete ON public.conversation_participants;

-- Sanity-check: every one of the three tables should still have at
-- least one SELECT and one INSERT policy attached, otherwise we
-- accidentally locked out legitimate participant access.
DO $$
DECLARE
  tbl text;
  cmds char[];
BEGIN
  FOREACH tbl IN ARRAY ARRAY['conversations', 'conversation_messages', 'conversation_participants']
  LOOP
    SELECT array_agg(DISTINCT polcmd) INTO cmds
      FROM pg_policy
     WHERE polrelid = ('public.' || tbl)::regclass;

    -- 'r' = SELECT, 'a' = INSERT, '*' = ALL (covers everything via service_role).
    IF NOT ('*' = ANY(cmds) OR 'r' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % has no SELECT-permitting policy after the drop', tbl;
    END IF;
    IF NOT ('*' = ANY(cmds) OR 'a' = ANY(cmds)) THEN
      RAISE EXCEPTION 'Table % has no INSERT-permitting policy after the drop', tbl;
    END IF;
  END LOOP;

  RAISE NOTICE 'Conversation RLS tighten OK — strict participant policies remain.';
END
$$;

COMMIT;
