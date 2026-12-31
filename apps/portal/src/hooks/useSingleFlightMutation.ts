import { useRef } from 'react';
import type { UseMutateFunction } from '@tanstack/react-query';

/** React Query publishes isPending on a later render. Claim the submit synchronously,
 * including time spent waiting for a second factor, and release on either outcome. */
export function useSingleFlightMutation<Data, Failure, Input>(
  mutate: UseMutateFunction<Data, Failure, Input>,
): UseMutateFunction<Data, Failure, Input> {
  const busy = useRef(false);
  return (...args) => {
    if (busy.current) return;
    busy.current = true;
    const options = args[1];
    args[1] = {
      ...options,
      onSettled: (...result) => {
        busy.current = false;
        options?.onSettled?.(...result);
      },
    };
    mutate(...args);
  };
}
