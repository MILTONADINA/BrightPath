import { useCallback, useRef } from 'react';

/**
 * One intent id per user intent. The same id is reused while the payload is
 * unchanged (a retry after a lost response returns the recorded transition),
 * and a new id is minted when the payload changes or after a confirmed
 * success, so an edited request never collides with the earlier one.
 */
export function useDiscussionIntent() {
  const current = useRef<{ digest: string; id: string } | null>(null);

  const intentFor = useCallback((payload: unknown): string => {
    const digest = JSON.stringify(payload);
    if (current.current && current.current.digest === digest) return current.current.id;
    const id = crypto.randomUUID();
    current.current = { digest, id };
    return id;
  }, []);

  const settle = useCallback(() => {
    current.current = null;
  }, []);

  return { intentFor, settle };
}
