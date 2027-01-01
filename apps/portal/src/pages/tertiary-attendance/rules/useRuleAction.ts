/**
 * One intent id for one content: a second send, a factor step-up, a lost answer
 * and an edit that is undone all keep it. Only a confirmed success retires it.
 * The content names the school, so another school never shares an id.
 */
import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { newAcademicIntentId } from '@/lib/api/academic-versions';

export function useRuleAction<V extends object>(
  run: (variables: V, intentId: string) => Promise<void>,
  onDone?: () => void
) {
  const queryClient = useQueryClient();
  const intents = useRef(new Map<string, string>());
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: async (variables: V) => {
      const content = JSON.stringify(variables);
      const id = intents.current.get(content) ?? newAcademicIntentId();
      intents.current.set(content, id);
      await run(variables, id);
      intents.current.delete(content);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tertiary-rules'] });
      onDone?.();
    },
    onSettled: () => {
      inFlight.current = false;
    },
  });
  const send = (variables: V) => {
    if (inFlight.current) return;
    inFlight.current = true;
    mutation.mutate(variables);
  };
  return { ...mutation, send };
}
