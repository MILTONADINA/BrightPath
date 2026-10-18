import { useMemo, useRef } from 'react';

/**
 * One idempotency identity per user action. `take(key)` returns the intent held
 * for that action, minting it on the first submit; a re-submit after a timeout
 * or error reuses it until `clear(key)` runs on success, so the backend can
 * replay the original outcome instead of applying the action twice.
 */
export interface LeaveIntentHolder {
  take: (key: string) => string;
  clear: (key: string) => void;
}

export function useLeaveIntent(): LeaveIntentHolder {
  const held = useRef(new Map<string, string>());
  return useMemo(
    () => ({
      take: (key: string) => {
        const existing = held.current.get(key);
        if (existing) return existing;
        const minted = crypto.randomUUID();
        held.current.set(key, minted);
        return minted;
      },
      clear: (key: string) => {
        held.current.delete(key);
      },
    }),
    [],
  );
}
