import { useEffect, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { subscribeToTableChanges } from '@/lib/api/realtime';

/**
 * Compatibility hook over the durable event feed. A hint only invalidates the
 * named query; the normal NestJS read supplies current, authorized data.
 */
export function useRealtimeSync(table: string, queryKey: string[]) {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const serialized = JSON.stringify(queryKey);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const stableQueryKey = useMemo(() => queryKey, [serialized]);

  useEffect(() => {
    if (!profile?.tenant_id) return;
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: stableQueryKey });
    };
    const subscription = subscribeToTableChanges(
      table,
      undefined,
      refresh,
      refresh,
    );
    return subscription.unsubscribe;
  }, [table, stableQueryKey, queryClient, profile?.tenant_id]);
}
