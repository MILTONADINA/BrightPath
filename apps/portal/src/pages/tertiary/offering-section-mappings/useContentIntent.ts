import { useCallback, useRef } from 'react';

/**
 * One intent id for one content: a step-up retry, a lost answer or an edit that
 * is undone repeats the same act. `forget` starts afresh once it has answered.
 */
export function useContentIntent() {
  const intents = useRef(new Map<string, string>());
  const intentFor = useCallback((content: readonly unknown[]) => {
    const key = JSON.stringify(content);
    const held = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, held);
    return held;
  }, []);
  const forget = useCallback(() => intents.current.clear(), []);
  return { intentFor, forget };
}
