/** One save of a screen: a second click while it is sent does nothing. */
import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ruleWriter, type RuleWriteKey } from './ruleWrite';

export function useRuleAction<V extends { draftId?: string }>(
  key: RuleWriteKey,
  onDone?: () => void
) {
  const queryClient = useQueryClient();
  const [write] = useState(ruleWriter);
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: ({ draftId, ...body }: V) => write(key, body, draftId),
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
