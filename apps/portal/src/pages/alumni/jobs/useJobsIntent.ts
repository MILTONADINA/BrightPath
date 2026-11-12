import { useCallback, useRef } from 'react';
import { newAlumniJobsIntent } from '@/lib/api/alumni-jobs';

/**
 * One client intent per semantic payload. A retry of the same payload (for
 * example after an indeterminate network failure) reuses the intent so the
 * server replays instead of applying twice; any edit, or `renew()` after a
 * committed success, starts a fresh intent.
 */
export function useJobsIntent() {
  const current = useRef<{ key: string; id: string } | null>(null);

  const intentFor = useCallback((payloadKey: string): string => {
    if (current.current && current.current.key === payloadKey) return current.current.id;
    const id = newAlumniJobsIntent();
    current.current = { key: payloadKey, id };
    return id;
  }, []);

  const renew = useCallback(() => {
    current.current = null;
  }, []);

  return { intentFor, renew };
}
