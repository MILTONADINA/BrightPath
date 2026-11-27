import { useCallback, useRef } from 'react';
import { newCustodyIntent, type CustodyIntent } from './custody-request';

/**
 * One intent per user attempt (FR-012). `intentFor(payloadKey)` returns the
 * current intent while the payload is unchanged, so a retry after a lost
 * response reuses the same `intent_id` and `Idempotency-Key`; a different
 * payload starts a new attempt. `clear()` ends the attempt after a definitive
 * answer (success, stored-for-reconciliation, or a refusal the user must act on).
 */
export function useAttemptIntent() {
  const attempt = useRef<{ key: string; intent: CustodyIntent } | null>(null);

  const intentFor = useCallback((payloadKey: string): CustodyIntent => {
    if (!attempt.current || attempt.current.key !== payloadKey) {
      attempt.current = { key: payloadKey, intent: newCustodyIntent() };
    }
    return attempt.current.intent;
  }, []);

  const clear = useCallback(() => {
    attempt.current = null;
  }, []);

  const pendingKey = useCallback(() => attempt.current?.key ?? null, []);

  return { intentFor, clear, pendingKey };
}
