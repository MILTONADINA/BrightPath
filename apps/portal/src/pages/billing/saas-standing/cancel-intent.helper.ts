/**
 * Intent reuse for the feature 93 cancel flow (FR-011, Failure Modes
 * "Network loss during cancel").
 *
 * The same request (same effective time, reason and base version) keeps the
 * same intent_id across retries, so a lost response is reconciled by the
 * server returning the one CancellationRecord. A changed request gets a new
 * intent_id, so it is never rejected as "same key, different payload".
 */

import { useCallback, useRef } from 'react';
import { newIntentId, type CancellationRequest } from '@/lib/api/saas-lifecycle';

export function cancellationRequestKey(request: CancellationRequest): string {
  return JSON.stringify([request.base_version, request.effective_at, request.reason.trim()]);
}

export interface IntentSlot {
  key: string;
  intentId: string;
}

/** Pure form of the rule, used by the hook and by tests. */
export function nextIntentSlot(
  current: IntentSlot | null,
  request: CancellationRequest,
  mint: () => string = newIntentId,
): IntentSlot {
  const key = cancellationRequestKey(request);
  if (current && current.key === key) return current;
  return { key, intentId: mint() };
}

export function useCancellationIntent() {
  const slot = useRef<IntentSlot | null>(null);

  const intentFor = useCallback((request: CancellationRequest): string => {
    slot.current = nextIntentSlot(slot.current, request);
    return slot.current.intentId;
  }, []);

  const reset = useCallback(() => {
    slot.current = null;
  }, []);

  return { intentFor, reset };
}
