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

export function useCollectionIntent(content?: readonly unknown[]) {
  const intents = useRef(new Map<string, string>());
  const key = JSON.stringify(content ?? [], (_, value) =>
    typeof value === 'string' ? value.trim() : value);

  /** The id for the action in progress; created on first use. */
  const intentFor = useCallback((): string => {
    const id = intents.current.get(key) ?? newIntentId();
    intents.current.set(key, id);
    return id;
  }, [key]);

  /** Call only after a conclusive outcome, before starting a new action. */
  const finish = useCallback(() => {
    intents.current.delete(key);
  }, [key]);

  return { intentFor, finish };
}
