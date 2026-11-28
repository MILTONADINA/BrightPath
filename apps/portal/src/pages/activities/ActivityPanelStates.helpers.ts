import { useCallback, useRef, useState } from 'react';
import { newIntentId } from './activitiesApi';

/**
 * Single-flight submit with a stable intent (INV-CONC-010, FR-009). The
 * intent id survives a failed or unconfirmed attempt so a retry replays the
 * same intent; it is renewed only after a confirmed success or an explicit
 * reset (for example when the user edits the input that defines the effect).
 */
export function useSingleFlightIntent() {
  const intentRef = useRef<string>(newIntentId());
  const inFlightRef = useRef(false);
  const [pending, setPending] = useState(false);

  const run = useCallback(async <T,>(effect: (intentId: string) => Promise<T>): Promise<T | undefined> => {
    if (inFlightRef.current) return undefined;
    inFlightRef.current = true;
    setPending(true);
    try {
      const outcome = await effect(intentRef.current);
      intentRef.current = newIntentId();
      return outcome;
    } finally {
      inFlightRef.current = false;
      setPending(false);
    }
  }, []);

  const reset = useCallback(() => {
    if (!inFlightRef.current) intentRef.current = newIntentId();
  }, []);

  return { run, pending, reset, currentIntentId: () => intentRef.current };
}

export function formatSchoolTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? iso : value.toLocaleString();
}
