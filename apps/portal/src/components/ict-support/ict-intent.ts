/**
 * FR-006 / FR-003: one intent id per user intent.
 *
 * The id is minted lazily on the first submit of a form and reused, unchanged,
 * for every retry of that same intent: it is sent both as the
 * `Idempotency-Key` header and as the body `intent_id`, so a lost response
 * retried online reproduces the server's first outcome instead of creating a
 * second effect. It lives only in component memory: never in localStorage,
 * IndexedDB or a service worker, and it is never replayed after a reload.
 *
 * Reset rules (applied by callers):
 * - after a confirmed success: the intent is complete;
 * - after a definite refusal (validation, conflict, denial): no effect
 *   happened, so the next submit is a new intent;
 * - NOT after an indeterminate failure (no response): the retry must reuse it.
 */
import { useCallback, useRef } from 'react';

export function newIctIntentId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback for runtimes without randomUUID: RFC 4122 v4 from getRandomValues.
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export interface IctIntent {
  /** The current intent id, minted on first use. */
  get: () => string;
  /** True once an id has been minted and not yet reset. */
  isPending: () => boolean;
  reset: () => void;
}

export function useIctIntent(): IctIntent {
  const ref = useRef<string | null>(null);
  const get = useCallback(() => {
    if (ref.current === null) ref.current = newIctIntentId();
    return ref.current;
  }, []);
  const isPending = useCallback(() => ref.current !== null, []);
  const reset = useCallback(() => {
    ref.current = null;
  }, []);
  return { get, isPending, reset };
}

/** Request config carrying the idempotency transport for one intent. */
export function ictWriteConfig(intentId: string): { headers: Record<string, string> } {
  return { headers: { 'Idempotency-Key': intentId } };
}
