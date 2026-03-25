-- ============================================================================
-- Migration: Optimize conversation RLS policy performance
-- Date: 2026-03-24
-- Purpose: The conversation RLS policies use nested subqueries against
--          conversation_participants. This migration:
--          1. Adds a covering index on (user_id, conversation_id) with left_at
--             filter to speed up the EXISTS subqueries
--          2. Replaces the self-referencing subquery on conversation_participants
--             (which joins the table to itself) with a simpler auth.uid() check
-- ============================================================================

-- 1. Add covering index for the participant membership check used by RLS policies.
--    The existing unique index is on (conversation_id, user_id) but the RLS
--    policies filter by user_id first (auth.uid()), so a (user_id, conversation_id)
--    index with a partial filter on left_at IS NULL is optimal.
CREATE INDEX IF NOT EXISTS idx_conv_participants_user_conv_active
    ON public.conversation_participants (user_id, conversation_id)
    WHERE left_at IS NULL;

-- 2. Replace the self-referencing policy on conversation_participants.
--    The current conv_participants_select policy does:
--      EXISTS (SELECT 1 FROM conversation_participants cp2
--              WHERE cp2.conversation_id = conversation_participants.conversation_id
--                AND cp2.user_id = auth.uid() AND cp2.left_at IS NULL)
--    This causes PostgreSQL to scan the same table recursively for every row.
--    Replace with a direct check: the user can see all participants of any
--    conversation they are part of, using an IN clause against just their own rows.

DROP POLICY IF EXISTS conv_participants_select ON public.conversation_participants;

CREATE POLICY conv_participants_select ON public.conversation_participants
    FOR SELECT USING (
        conversation_id IN (
            SELECT cp.conversation_id
            FROM public.conversation_participants cp
            WHERE cp.user_id = auth.uid()
              AND cp.left_at IS NULL
        )
    );

-- Note: The conversations and conversation_messages policies use EXISTS against
-- conversation_participants which is fine — those are cross-table joins that
-- benefit from the new partial index above. No need to rewrite them.
