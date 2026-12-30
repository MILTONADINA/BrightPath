/**
 * One user action with one intent id: a retry reuses it, a success rotates it.
 * Online only; nothing is queued.
 */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { newAcademicIntentId } from '@/lib/api/academic-versions';

export function useRecordAction<V>(
  run: (variables: V, intentId: string) => Promise<unknown>,
  refresh: readonly unknown[],
  onDone?: () => void,
) {
  const queryClient = useQueryClient();
  const [intent, setIntent] = useState(() => ({ id: newAcademicIntentId(), body: '' }));
  return useMutation({
    mutationFn: (variables: V) => {
      // A changed request is a new intent; the same one retried keeps its id.
      const body = JSON.stringify(variables);
      const id = intent.body && intent.body !== body ? newAcademicIntentId() : intent.id;
      setIntent({ id, body });
      return run(variables, id);
    },
    onSuccess: () => {
      setIntent({ id: newAcademicIntentId(), body: '' });
      void queryClient.invalidateQueries({ queryKey: refresh });
      onDone?.();
    },
  });
}
