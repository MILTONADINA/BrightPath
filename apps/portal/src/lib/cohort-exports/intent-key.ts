import { useCallback, useRef } from 'react';
import { newCohortExportIntentId } from './api';

/**
 * One intent id per user intent (SECURITY_SPEC 1.5, feature 56). The same id is reused
 * for every retry of that intent, so a lost response or double click replays instead
 * of creating a second export, grant, cancel or revoke. Call `reset` once the intent
 * has a definite outcome (success, or the user changed what they are asking for).
 */
export function useCohortExportIntentKey() {
  const ref = useRef<Map<string, string>>(new Map());

  const get = useCallback((scope: string): string => {
    const existing = ref.current.get(scope);
    if (existing) return existing;
    const created = newCohortExportIntentId();
    ref.current.set(scope, created);
    return created;
  }, []);

  const reset = useCallback((scope: string): void => {
    ref.current.delete(scope);
  }, []);

  return { get, reset };
}
