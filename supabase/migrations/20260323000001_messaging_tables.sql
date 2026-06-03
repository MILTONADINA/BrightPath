-- ============================================================================
-- Batch 10.3: Real-time messaging infrastructure
-- Adds client_message_id for idempotency, message_read_receipts table,
-- RLS policies for conversations/messages/participants, and additional indexes.
-- ============================================================================

-- 1. Add client_message_id column to conversation_messages for idempotency
ALTER TABLE public.conversation_messages
  ADD COLUMN IF NOT EXISTS client_message_id text;

-- Unique constraint: one client_message_id per sender per conversation
CREATE UNIQUE INDEX IF NOT EXISTS idx_conv_messages_client_msg_id
  ON public.conversation_messages (conversation_id, sender_id, client_message_id)
  WHERE client_message_id IS NOT NULL;

-- Additional index for cursor-based pagination (conversation + created_at desc)
CREATE INDEX IF NOT EXISTS idx_conv_messages_conv_created
  ON public.conversation_messages (conversation_id, created_at DESC);

-- Index for sender lookups
CREATE INDEX IF NOT EXISTS idx_conv_messages_sender
  ON public.conversation_messages (sender_id);

-- Index for tenant scoping
CREATE INDEX IF NOT EXISTS idx_conv_messages_tenant
  ON public.conversation_messages (tenant_id);

-- 2. Create message_read_receipts table
CREATE TABLE IF NOT EXISTS public.message_read_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  last_read_message_id uuid NOT NULL REFERENCES public.conversation_messages(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE (conversation_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_msg_read_receipts_conv
  ON public.message_read_receipts (conversation_id);
CREATE INDEX IF NOT EXISTS idx_msg_read_receipts_user
  ON public.message_read_receipts (user_id);
CREATE INDEX IF NOT EXISTS idx_msg_read_receipts_tenant
  ON public.message_read_receipts (tenant_id);

-- 3. Additional indexes on conversation_participants
CREATE INDEX IF NOT EXISTS idx_conv_participants_user
  ON public.conversation_participants (user_id);
CREATE INDEX IF NOT EXISTS idx_conv_participants_tenant
  ON public.conversation_participants (tenant_id);

-- ============================================================================
-- 4. Enable RLS on all messaging tables
-- ============================================================================

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_read_receipts ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 5. RLS Policies
-- ============================================================================

-- Helper: check if user is a participant of a conversation
-- (used in policies below via subquery to avoid function overhead)

-- ── conversations ──────────────────────────────────────────────────────

-- Users can see conversations they participate in
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conversations_select_participant' AND tablename = 'conversations'
  ) THEN
    CREATE POLICY conversations_select_participant ON public.conversations
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM public.conversation_participants cp
          WHERE cp.conversation_id = conversations.id
            AND cp.user_id = auth.uid()
            AND cp.left_at IS NULL
        )
      );
  END IF;
END $$;

-- Users can create conversations (tenant-scoped)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conversations_insert_auth' AND tablename = 'conversations'
  ) THEN
    CREATE POLICY conversations_insert_auth ON public.conversations
      FOR INSERT WITH CHECK (
        auth.uid() IS NOT NULL
        AND tenant_id IS NOT NULL
      );
  END IF;
END $$;

-- Users can update conversations they participate in
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conversations_update_participant' AND tablename = 'conversations'
  ) THEN
    CREATE POLICY conversations_update_participant ON public.conversations
      FOR UPDATE USING (
        EXISTS (
          SELECT 1 FROM public.conversation_participants cp
          WHERE cp.conversation_id = conversations.id
            AND cp.user_id = auth.uid()
            AND cp.left_at IS NULL
        )
      );
  END IF;
END $$;

-- ── conversation_participants ──────────────────────────────────────────

-- Users can see participants of conversations they belong to
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_participants_select' AND tablename = 'conversation_participants'
  ) THEN
    CREATE POLICY conv_participants_select ON public.conversation_participants
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM public.conversation_participants cp2
          WHERE cp2.conversation_id = conversation_participants.conversation_id
            AND cp2.user_id = auth.uid()
            AND cp2.left_at IS NULL
        )
      );
  END IF;
END $$;

-- Authenticated users can be added to conversations
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_participants_insert' AND tablename = 'conversation_participants'
  ) THEN
    CREATE POLICY conv_participants_insert ON public.conversation_participants
      FOR INSERT WITH CHECK (
        auth.uid() IS NOT NULL
        AND tenant_id IS NOT NULL
      );
  END IF;
END $$;

-- Users can update their own participation (mute, leave)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_participants_update_self' AND tablename = 'conversation_participants'
  ) THEN
    CREATE POLICY conv_participants_update_self ON public.conversation_participants
      FOR UPDATE USING (user_id = auth.uid());
  END IF;
END $$;

-- ── conversation_messages ──────────────────────────────────────────────

-- Users can read messages in conversations they participate in
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_messages_select' AND tablename = 'conversation_messages'
  ) THEN
    CREATE POLICY conv_messages_select ON public.conversation_messages
      FOR SELECT USING (
        EXISTS (
          SELECT 1 FROM public.conversation_participants cp
          WHERE cp.conversation_id = conversation_messages.conversation_id
            AND cp.user_id = auth.uid()
            AND cp.left_at IS NULL
        )
      );
  END IF;
END $$;

-- Users can send messages to conversations they participate in
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_messages_insert' AND tablename = 'conversation_messages'
  ) THEN
    CREATE POLICY conv_messages_insert ON public.conversation_messages
      FOR INSERT WITH CHECK (
        sender_id = auth.uid()
        AND EXISTS (
          SELECT 1 FROM public.conversation_participants cp
          WHERE cp.conversation_id = conversation_messages.conversation_id
            AND cp.user_id = auth.uid()
            AND cp.left_at IS NULL
        )
      );
  END IF;
END $$;

-- Users can update (edit) their own messages
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_messages_update_own' AND tablename = 'conversation_messages'
  ) THEN
    CREATE POLICY conv_messages_update_own ON public.conversation_messages
      FOR UPDATE USING (sender_id = auth.uid());
  END IF;
END $$;

-- ── message_read_receipts ──────────────────────────────────────────────

-- Users can read their own read receipts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'msg_read_receipts_select_own' AND tablename = 'message_read_receipts'
  ) THEN
    CREATE POLICY msg_read_receipts_select_own ON public.message_read_receipts
      FOR SELECT USING (user_id = auth.uid());
  END IF;
END $$;

-- Users can insert their own read receipts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'msg_read_receipts_insert_own' AND tablename = 'message_read_receipts'
  ) THEN
    CREATE POLICY msg_read_receipts_insert_own ON public.message_read_receipts
      FOR INSERT WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- Users can update their own read receipts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'msg_read_receipts_update_own' AND tablename = 'message_read_receipts'
  ) THEN
    CREATE POLICY msg_read_receipts_update_own ON public.message_read_receipts
      FOR UPDATE USING (user_id = auth.uid());
  END IF;
END $$;

-- ============================================================================
-- 6. Service role bypass (for NestJS backend)
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conversations_service_role' AND tablename = 'conversations'
  ) THEN
    CREATE POLICY conversations_service_role ON public.conversations
      FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_participants_service_role' AND tablename = 'conversation_participants'
  ) THEN
    CREATE POLICY conv_participants_service_role ON public.conversation_participants
      FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'conv_messages_service_role' AND tablename = 'conversation_messages'
  ) THEN
    CREATE POLICY conv_messages_service_role ON public.conversation_messages
      FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
      );
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE policyname = 'msg_read_receipts_service_role' AND tablename = 'message_read_receipts'
  ) THEN
    CREATE POLICY msg_read_receipts_service_role ON public.message_read_receipts
      FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
      );
  END IF;
END $$;

-- ============================================================================
-- 7. Enable Supabase Realtime for conversation_messages
-- This enables Postgres Changes events for real-time message delivery
-- ============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_messages;
