import { useCallback, useState } from 'react';

/**
 * Forward/back paging over an opaque keyset cursor. The backend only walks
 * forward, so the cursors of the pages already shown are kept as a stack.
 */
export function useCursorPager() {
  const [stack, setStack] = useState<string[]>([]);
  const after = stack[stack.length - 1] ?? '';
  const next = useCallback((cursor: string | null) => {
    if (cursor) setStack((previous) => [...previous, cursor]);
  }, []);
  const previous = useCallback(() => setStack((current) => current.slice(0, -1)), []);
  const reset = useCallback(() => setStack([]), []);
  return { after, canGoBack: stack.length > 0, next, previous, reset };
}
