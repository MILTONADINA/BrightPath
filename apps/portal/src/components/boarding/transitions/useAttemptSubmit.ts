/**
 * Single-flight submit for one boarding mutation attempt (FR-012). Remembers
 * the exact payload of the attempt so a "not confirmed" retry re-sends the
 * same payload under the same intent. Nothing is sent while offline.
 */

import { useCallback, useState } from 'react';
import type { MutationIntent } from '@/lib/api/boarding/intent';
import { useIntentAttempt, type IntentAttempt } from './useIntentAttempt';

interface MutationLike<T> {
  isPending: boolean;
  mutate: (
    variables: { input: T; intent: MutationIntent },
    options: { onSuccess: () => void; onError: (error: unknown) => void },
  ) => void;
}

export interface AttemptSubmit<T> {
  attempt: IntentAttempt;
  submit: (input: T) => boolean;
  retry: () => void;
  /** Inputs are frozen while sending, while a retry is pending and after success. */
  frozen: boolean;
}

export function useAttemptSubmit<T>(
  mutation: MutationLike<T>,
  online: boolean,
  onSuccess?: () => void,
): AttemptSubmit<T> {
  const attempt = useIntentAttempt();
  const [last, setLast] = useState<T | null>(null);
  const { take, succeed, fail } = attempt;
  const { mutate } = mutation;

  const send = useCallback(
    (input: T) => {
      setLast(input);
      mutate(
        { input, intent: take() },
        {
          onSuccess: () => {
            succeed();
            onSuccess?.();
          },
          onError: (error) => fail(error),
        },
      );
    },
    [mutate, take, succeed, fail, onSuccess],
  );

  const submit = (input: T) => {
    if (!online || mutation.isPending || attempt.locked) return false;
    send(input);
    return true;
  };

  const retry = () => {
    if (last === null || !online || mutation.isPending) return;
    send(last);
  };

  return {
    attempt,
    submit,
    retry,
    frozen: mutation.isPending || attempt.locked || attempt.outcome?.kind === 'success',
  };
}
