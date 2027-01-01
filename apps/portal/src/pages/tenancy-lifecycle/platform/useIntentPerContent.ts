import { useRef } from 'react';
import { newIntentId } from '../lifecycle-screen-shared';

/**
 * One intent id for one content (path and body, so one tenant). A step-up, a
 * lost answer or an undone edit repeats the same id; other content gets its own.
 */
export function useIntentPerContent() {
  const intents = useRef(new Map<string, string>());
  return (content: unknown): string => {
    const key = JSON.stringify(content);
    const id = intents.current.get(key) ?? newIntentId();
    intents.current.set(key, id);
    return id;
  };
}
