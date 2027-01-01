/**
 * features/feature-09 FR-024.d. One intent id for one content: a retry after a
 * step-up or a lost answer sends the same id, an edit gets another, and an
 * undone edit gets the first one back. `forget` runs after a recorded save.
 */
import { useCallback, useRef } from 'react';
import { newIntentId } from '@/lib/api/comm-safety';

export function useContentIntent() {
  const ids = useRef(new Map<string, string>());
  const intentFor = useCallback((content: unknown): string => {
    const key = JSON.stringify(content);
    const known = ids.current.get(key);
    if (known) return known;
    const made = newIntentId();
    ids.current.set(key, made);
    return made;
  }, []);
  const forget = useCallback(() => ids.current.clear(), []);
  return { intentFor, forget };
}
