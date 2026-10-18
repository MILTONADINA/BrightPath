import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { subscribeToEventFeed } from '@/lib/api/realtime';

/**
 * Invalidates the authoritative REST caches when a durable conversation hint
 * arrives. Event payloads are never inserted into cache as business data.
 */
export function useRealtimeMessages(conversationId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!conversationId) return;
    const refresh = () => {
      void queryClient.invalidateQueries({
        queryKey: ['messages', conversationId],
      });
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
    };
    const subscription = subscribeToEventFeed({
      onEvent: (event) => {
        if (
          event.type === 'new_message' &&
          event.entity_type === 'conversation_message' &&
          event.payload.conversationId === conversationId
        ) {
          refresh();
        }
      },
      onResync: refresh,
    });
    return subscription.unsubscribe;
  }, [conversationId, queryClient]);
}
