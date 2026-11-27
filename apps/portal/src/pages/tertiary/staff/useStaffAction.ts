/**
 * One idempotent staff mutation: keeps the intent id stable for an unchanged
 * payload, blocks double submission while pending, and exposes a typed error.
 * A confirmed success starts a new intent for the next submission.
 */
import { useCallback, useState } from 'react';
import { toStaffApiError, type StaffApiError } from '@/lib/api/tertiary-staff';
import { useIntentId } from './staff-intent';

export function useStaffAction<I, R>(
  call: (input: I, intentId: string) => Promise<R>,
  payloadDigest: string,
) {
  const { intentId, renew } = useIntentId(payloadDigest);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<StaffApiError | null>(null);
  const [result, setResult] = useState<R | null>(null);

  const run = useCallback(
    async (input: I): Promise<R | null> => {
      if (pending) return null;
      setPending(true);
      setError(null);
      setResult(null);
      try {
        const value = await call(input, intentId);
        setResult(value);
        renew();
        return value;
      } catch (thrown) {
        // The intent id is kept, so a retry of the same payload replays.
        setError(toStaffApiError(thrown));
        return null;
      } finally {
        setPending(false);
      }
    },
    [call, intentId, pending, renew],
  );

  const reset = useCallback(() => {
    setError(null);
    setResult(null);
  }, []);

  return { run, pending, error, result, intentId, reset };
}
