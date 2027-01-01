import { useMemo, useRef } from 'react';
import { newLocalePolicyIntentId } from '@/lib/api/locale-policy';

/**
 * One intent id for one content (the school belongs to the content) for as long
 * as the form lives: the same content keeps its id through a step-up, a lost
 * answer and an edit that is undone. Memory only; nothing is stored or queued.
 */
export function useContentIntent() {
  const ids = useRef(new Map<string, string | undefined>());
  return useMemo(() => Object.assign((content: unknown): string => {
    const key = JSON.stringify(content);
    let id = ids.current.get(key);
    if (!id) ids.current.set(key, (id = newLocalePolicyIntentId()));
    return id;
  }, {
    /** The server confirmed this content; sending it again is a new act. */
    settled: (content: unknown) => { ids.current.set(JSON.stringify(content), undefined); },
  }), []);
}
