/**
 * One intent id for one content at one school: the same request sent again (a
 * step-up, a lost answer, an edit that was undone) keeps its id; a success
 * forgets it. Held in memory only; nothing retries by itself.
 */
import { useCallback, useRef } from 'react';
import { newAcademicIntentId } from '@/lib/api/academic-versions';
import { stableStringify } from '@/pages/learner-membership/progression-intent';

export function useKeptIntent() {
  const kept = useRef(new Map<string, string>());
  const intentFor = useCallback((content: unknown) => {
    const key = stableStringify(content);
    const id = kept.current.get(key) ?? newAcademicIntentId();
    kept.current.set(key, id);
    return id;
  }, []);
  // After a success the ledger has moved: every later request is a new one.
  const settle = useCallback(() => kept.current.clear(), []);
  return { intentFor, settle };
}
