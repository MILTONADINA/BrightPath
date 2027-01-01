import { useCallback, useRef } from 'react';
import { newIntentId } from './lifecycle-screen-shared';

/**
 * One intent id for one content (feature 36 FR-018c AC4): a lost answer, a
 * step-up, a reopened dialog and an undone edit all send the same id again.
 * `done` forgets a content the server accepted.
 */
export function useContentIntent() {
  const held = useRef(new Map<string, string>());
  const intentFor = useCallback((content: object) => {
    const key = JSON.stringify(content);
    const id = held.current.get(key) ?? newIntentId();
    held.current.set(key, id);
    return id;
  }, []);
  const done = useCallback((content: object) => {
    held.current.delete(JSON.stringify(content));
  }, []);
  return { intentFor, done };
}
