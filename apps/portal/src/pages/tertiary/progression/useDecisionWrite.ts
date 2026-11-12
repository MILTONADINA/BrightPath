/**
 * Shared write state for the progression decision dialogs. Holds one intent id
 * across failed attempts (a retry replays, never duplicates), turns a refusal
 * into plain text, and marks the form BLOCKED when the refusal is a conflict
 * of interest or a stale record: the form then stays disabled until the
 * dialog is closed and the records reloaded.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  BLOCKING_CODES,
  newIntentId,
  readRefusal,
  refusalText,
  type Refusal,
} from './progression-write-api';

export const PROGRESSION_QUERY_ROOTS = [
  ['tertiary-progression-decisions'],
  ['tertiary-deferrals'],
] as const;

export function useDecisionWrite<TResult>(submit: (intentId: string) => Promise<TResult>) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [intentId, setIntentId] = useState(newIntentId);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const [result, setResult] = useState<TResult | null>(null);

  const mutation = useMutation({
    mutationFn: () => submit(intentId),
    onSuccess: (value) => {
      setIntentId(newIntentId());
      setRefusal(null);
      setResult(value);
      for (const queryKey of PROGRESSION_QUERY_ROOTS) {
        void queryClient.invalidateQueries({ queryKey: [...queryKey] });
      }
    },
    onError: (error) => {
      setResult(null);
      setRefusal(readRefusal(error));
    },
  });

  const blocked = refusal !== null && refusal.code !== null && BLOCKING_CODES.has(refusal.code);

  function reset() {
    setIntentId(newIntentId());
    setRefusal(null);
    setResult(null);
    mutation.reset();
  }

  function reloadRecords() {
    for (const queryKey of PROGRESSION_QUERY_ROOTS) {
      void queryClient.invalidateQueries({ queryKey: [...queryKey] });
    }
  }

  return {
    online,
    pending: mutation.isPending,
    /** Fields and submit are disabled while offline, saving, blocked or done. */
    disabled: !online || mutation.isPending || blocked || result !== null,
    blocked,
    refusal,
    refusalMessage: refusal ? refusalText(refusal) : null,
    result,
    send: () => {
      if (!online) return;
      mutation.mutate();
    },
    reset,
    reloadRecords,
  };
}
