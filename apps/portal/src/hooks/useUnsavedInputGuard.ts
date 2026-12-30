import { useCallback, useContext, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { UnsavedInputContext } from '@/components/unsaved-input/UnsavedInputContext';
import type { LeaveAction } from '@/components/unsaved-input/UnsavedInputContext';

/** Shown when a session ends while a screen still holds unsaved input. */
export const UNSAVED_INPUT_LOST_MESSAGE =
  'Your session ended. Unsaved input on the previous screen was not saved.';

/**
 * Reports whether a screen holds typed input that a save has not committed. While
 * `dirty` is true, leaving the screen (navigation, back, sign-out, tab close) asks the
 * user to stay or discard. Outside a provider the hook does nothing.
 */
export function useUnsavedInputGuard(dirty: boolean, inputKey?: string): void {
  const registry = useContext(UnsavedInputContext);
  const tokenRef = useRef<symbol>(Symbol('unsaved-input'));
  const token = tokenRef.current;

  // Re-reported on every render so a screen that stays mounted after a confirmed discard
  // is guarded again.
  useEffect(() => {
    registry?.setDirty(token, dirty, inputKey);
  });

  useEffect(() => {
    if (!registry) return undefined;
    return () => registry.setDirty(token, false);
  }, [registry, token]);
}

/**
 * Runs `action` (for example, sign-out) only after the unsaved-input warning is
 * resolved. The returned promise settles when `action` does, and never if the user
 * chooses to stay. With no dirty screen, or outside a provider, `action` runs at once.
 */
export function useGuardedLeave({ sessionEnd = false }: { sessionEnd?: boolean } = {}): (
  action: LeaveAction
) => Promise<void> {
  const registry = useContext(UnsavedInputContext);
  return useCallback(
    (action) =>
      registry ? registry.guardLeave(action, sessionEnd) : action((navigate) => navigate()),
    [registry, sessionEnd]
  );
}

/**
 * A forced session end discloses unsaved loss and bypasses any pending navigation
 * warning for the entire teardown. It never persists the input or postpones logout.
 */
export function useForcedLeave(): (action: LeaveAction) => Promise<void> {
  const registry = useContext(UnsavedInputContext);
  return useCallback(
    (action) => {
      if (registry?.hasUnsavedInput() && !registry.isLeaving())
        toast.warning(UNSAVED_INPUT_LOST_MESSAGE);
      return registry ? registry.forceLeave(action) : action((navigate) => navigate());
    },
    [registry]
  );
}
