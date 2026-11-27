import { useCallback, useRef } from 'react';
import { newIntentId } from '@/lib/api/hr-employments';

/**
 * One intent id per draft (FR-003 / FR-006). Retrying the same draft after a
 * lost response reuses the id, so the server returns the first outcome
 * instead of creating a second record. Changing the draft starts a new intent,
 * because a different request under an old intent is refused by the server.
 * The id lives in memory only: nothing is stored or queued.
 */
export function useDraftIntent() {
  const ref = useRef<{ digest: string; id: string } | null>(null);

  const intentFor = useCallback((draft: unknown): string => {
    const digest = JSON.stringify(draft);
    if (!ref.current || ref.current.digest !== digest) {
      ref.current = { digest, id: newIntentId() };
    }
    return ref.current.id;
  }, []);

  const reset = useCallback(() => {
    ref.current = null;
  }, []);

  return { intentFor, reset };
}
