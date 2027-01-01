/**
 * One intent id per content (FR-003): the same content keeps its id through a
 * step-up, a lost answer, a refusal and an edit that is undone. Only a
 * confirmed result ends it. Memory only.
 */
import { useCallback, useRef } from 'react';

export function useContentIntents() {
  const held = useRef(new Map<string, string>());
  const intentFor = useCallback((content: string): string => {
    const id = held.current.get(content) ?? crypto.randomUUID();
    held.current.set(content, id);
    return id;
  }, []);
  const finish = useCallback((content: string) => {
    held.current.delete(content);
  }, []);
  return { intentFor, finish };
}

export type ContentIntents = ReturnType<typeof useContentIntents>;
