/**
 * One `intent_id` per logical user action. A retry after a lost response or
 * a 5xx reuses it, so the server returns its first outcome instead of
 * creating a second effect (FR-003, FR-006). The id lives only in component
 * memory: nothing is written to browser storage or a service worker,
 * and nothing is replayed after reconnect (FR-013).
 */
import { useCallback, useRef } from 'react';

function newIntentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  throw new Error('A secure random source is required to start this action.');
}

export function useCollectionIntent() {
  const current = useRef<string | null>(null);

  /** The id for the action in progress; created on first use. */
  const intentFor = useCallback((): string => {
    if (!current.current) current.current = newIntentId();
    return current.current;
  }, []);

  /** Call only after a conclusive outcome, before starting a new action. */
  const finish = useCallback(() => {
    current.current = null;
  }, []);

  return { intentFor, finish };
}
