/**
 * ARCHITECTURE DECISION: Direct Supabase Realtime connection.
 *
 * Approved exception to "all data through NestJS" rule.
 * Supabase Realtime requires direct client connection for push-based updates.
 * New messages are SENT through NestJS (POST /messages) for validation,
 * rate limiting, and push notification triggering.
 * Only the real-time SUBSCRIPTION is direct.
 * RLS policies enforce tenant isolation on the conversation_messages table.
 */
// DIRECT FETCH: This file uses Supabase Realtime intentionally — see docs/TECH_DEBT.md ARCH-1
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { ConversationMessage } from '@/lib/api/conversations';

/**
 * Subscribes to real-time message inserts for a conversation.
 * Supplements (does not replace) REST polling.
 * On new message: appends to TanStack Query cache instantly.
 * On subscription failure: logs warning, REST polling continues as fallback.
 */
export function useRealtimeMessages(conversationId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!conversationId) return;

    const channel = supabase
      .channel(`portal-messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'conversation_messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          queryClient.setQueryData(
            ['messages', conversationId],
            (old: ConversationMessage[] | undefined) => {
              if (!old) return [payload.new as ConversationMessage];
              // Deduplicate — REST and Realtime may deliver same message
              const exists = old.some((m) => m.id === (payload.new as ConversationMessage).id);
              if (exists) return old;
              return [...old, payload.new as ConversationMessage];
            },
          );
          // Also invalidate conversations list to update last_message_at
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.warn('[Realtime] Subscription failed for conversation', conversationId, '— REST polling continues as fallback');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, queryClient]);
}
