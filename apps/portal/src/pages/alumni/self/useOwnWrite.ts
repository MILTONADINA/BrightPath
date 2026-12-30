import { useState } from 'react';
import type { AlumniMutationIdentity } from '@/lib/api/alumni-onboarding';
import { newWriteIdentity } from '../readError.helpers';

/** One write at a time; a failure is kept and shown, never retried silently. */
export function useOwnWrite(onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [done, setDone] = useState(false);
  const run = async (send: (identity: AlumniMutationIdentity) => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    setDone(false);
    try {
      await send(newWriteIdentity());
      setDone(true);
      onDone();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, done, run };
}
