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
  // Kept per content, so a change that is undone gets its first id back.
  const ref = useRef(new Map<string, string>());

  const intentFor = useCallback((draft: unknown): string => {
    const digest = JSON.stringify(draft);
    const held = ref.current.get(digest) ?? newIntentId();
    ref.current.set(digest, held);
    return held;
  }, []);

  const reset = useCallback(() => {
    ref.current.clear();
  }, []);

  return { intentFor, reset };
}
