/**
 * Mutation helper that binds one intent id to one user action. A retry of
 * the same action (after a timeout or lost response) reuses the intent so the
 * backend deduplicates; a new action gets a fresh intent.
 */
import { useCallback, useRef } from 'react';
import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { newIntentId } from '@/lib/api/tertiary-exams-schedule';

export function useIntentMutation<TVars, TResult>(
  run: (vars: TVars, intentId: string) => Promise<TResult>,
  invalidate: QueryKey[] = [],
) {
  const queryClient = useQueryClient();
  const intent = useRef<string | null>(null);
  const mutation = useMutation({
    mutationFn: (vars: TVars) => {
      if (!intent.current) intent.current = newIntentId();
      return run(vars, intent.current);
    },
    onSuccess: async () => {
      intent.current = null;
      await Promise.all(
        invalidate.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
  });
  /** Call when the user starts a new, distinct action (e.g. opens a dialog). */
  const { reset } = mutation;
  const startNewIntent = useCallback(() => {
    intent.current = null;
    reset();
  }, [reset]);
  return { ...mutation, startNewIntent };
}
