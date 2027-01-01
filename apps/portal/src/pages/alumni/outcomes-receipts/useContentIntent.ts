/**
 * One intent id for one person's content (the school is part of it), kept through step-up,
 * a lost answer and an undone edit. A success retires it. Online only.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { newAcademicIntentId } from '@/lib/api/academic-versions';

const pending = new Map<string, string>();

export function useContentIntent<V>(
  act: string,
  run: (variables: V, intentId: string) => Promise<unknown>,
  refresh: readonly unknown[]
) {
  const queryClient = useQueryClient();
  // A second person on a shared device starts a new intent.
  const person = useAuth().user?.id ?? '';
  const keyOf = (variables: V) => `${person}:${act}:${JSON.stringify(variables)}`;
  return useMutation({
    mutationFn: (variables: V) => {
      const key = keyOf(variables);
      const id = pending.get(key) ?? newAcademicIntentId();
      pending.set(key, id);
      return run(variables, id);
    },
    onSuccess: (_result, variables) => {
      pending.delete(keyOf(variables));
      void queryClient.invalidateQueries({ queryKey: refresh });
    },
  });
}
