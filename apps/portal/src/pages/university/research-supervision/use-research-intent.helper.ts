/**
 * Intent custody for supervision mutations. One intent_id per user action: it
 * is kept while the payload is unchanged (so a retry after a lost response
 * replays the same intent and the backend returns the committed record) and is
 * replaced when the payload changes or after a confirmed success.
 */
import { useCallback, useRef } from 'react';
import { newResearchIntentId } from '@/lib/api/university/research-supervision';

export function useResearchIntent() {
  const intent = useRef<{ id: string; key: string } | null>(null);

  const intentFor = useCallback((payloadKey: string): string => {
    if (!intent.current || intent.current.key !== payloadKey) {
      intent.current = { id: newResearchIntentId(), key: payloadKey };
    }
    return intent.current.id;
  }, []);

  const settle = useCallback(() => {
    intent.current = null;
  }, []);

  return { intentFor, settle };
}
