import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { subscribeToNotifications } from '@/lib/api/realtime';

/** Keep the notification list current; RealtimeToast owns the single toast UX. */
export function useRealtimeNotifications(userId: string | undefined) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    };
    const subscription = subscribeToNotifications(userId, refresh, refresh);
    return subscription.unsubscribe;
  }, [userId, queryClient]);
}
