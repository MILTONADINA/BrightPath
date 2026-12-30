import { useForcedLeave, useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import { webSessionRefresh } from '@/lib/api/auth/web-session';
import { prodConsole } from '@/lib/production-logger';
import type { LeaveAction } from '@/components/unsaved-input/UnsavedInputContext';

/** G5.8: voluntary logout may wait; a dead/expired session must not. */
export function useSessionEnd(endSession: LeaveAction) {
  const guardLeave = useGuardedLeave({ sessionEnd: true });
  const forceLeave = useForcedLeave();
  const signOut = (options?: { forced?: boolean }): Promise<void> =>
    options?.forced ? forceLeave(endSession) : guardLeave(endSession);

  const refreshToken = async () => {
    try {
      const principal = await webSessionRefresh();
      if (!principal) throw new Error('Web session ended');
    } catch (error) {
      prodConsole.error('Error refreshing token:', error);
      await forceLeave(endSession);
    }
  };

  return { signOut, refreshToken };
}
