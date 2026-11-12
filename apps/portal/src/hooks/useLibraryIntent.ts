import { useCallback, useRef } from 'react';
import { newLibraryIntentId } from '@/lib/api/library/library-request';

/**
 * FR-003 / FR-006: one intent id per attempt. `take` returns the current id
 * (minting one on first use), so a retry of an unanswered request reuses it and
 * the server records the effect once. `renew` drops it after a success or when
 * the librarian changes the form, so a new attempt gets a new id.
 */
export function useLibraryIntent() {
  const current = useRef<string | null>(null);
  const take = useCallback(() => {
    if (!current.current) current.current = newLibraryIntentId();
    return current.current;
  }, []);
  const renew = useCallback(() => {
    current.current = null;
  }, []);
  return { take, renew };
}
