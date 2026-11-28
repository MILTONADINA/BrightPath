/**
 * Non-component helpers shared by the counseling case screens (feature 10,
 * Screen Requirements): the touch-target size, the online-status hook and the
 * 25-row cursor pager hook. Kept apart from CounselingStates.tsx so that file
 * exports only components (React Fast Refresh).
 */
import { useCallback, useEffect, useState } from 'react';

/** Touch targets of at least 48 x 48 CSS px (UX_SPEC section 7). */
export const TOUCH_TARGET = { minHeight: 48, minWidth: 48 } as const;

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

/** Cursor stack for keyset pages: back returns to the previous cursor. */
export function useCursorPager() {
  const [stack, setStack] = useState<(string | null)[]>([null]);
  const cursor = stack[stack.length - 1];
  const next = useCallback((nextCursor: string | null) => {
    if (nextCursor) setStack((s) => [...s, nextCursor]);
  }, []);
  const back = useCallback(() => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)), []);
  const reset = useCallback(() => setStack([null]), []);
  return { cursor, page: stack.length, next, back, reset };
}
