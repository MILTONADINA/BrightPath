import { useQuery } from '@tanstack/react-query';
import { useActiveSessions } from '@/hooks/useSessionManagement';
import { sessionsApi } from '@/lib/api/sessions';
import type { Session } from '@/types/session';

/**
 * Session inventory, with completeness reported EXPLICITLY.
 *
 * `complete` distinguishes "we listed every session" from "the details lookup
 * failed", so the UI can never present a partial list as the full one — a user
 * revoking "all other sessions" must not be told they are safe when a session we
 * could not enumerate is still live.
 *
 * Lives in its own module because a component file may only export components
 * (react-refresh/only-export-components); it was exported from SessionManagement
 * purely so tests could reach it.
 */
export interface SessionInventory {
  sessions: Session[];
  complete: boolean;
  verificationPending: boolean;
  detailsError?: Error;
}

export function useSessionInventoryCheck(userId?: string) {
  return useQuery({
    queryKey: ['session-inventory-completeness', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) throw new Error('Not authenticated');
      await sessionsApi.fetchUserSessionsWithDetails(userId);
      return true;
    },
  });
}

export function useCompleteSessionInventory() {
  const activeSessions = useActiveSessions();
  const check = useSessionInventoryCheck(activeSessions.data?.[0]?.user_id);
  const data: SessionInventory | undefined = activeSessions.data
    ? {
        sessions: activeSessions.data,
        complete: check.isSuccess,
        verificationPending: check.isPending,
        detailsError: check.error instanceof Error ? check.error : undefined,
      }
    : undefined;
  return {
    ...activeSessions,
    data,
    refetch: async () => {
      await Promise.all([activeSessions.refetch(), check.refetch()]);
    },
  };
}
