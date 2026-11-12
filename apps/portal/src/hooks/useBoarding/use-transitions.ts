/**
 * Boarding custody transition hooks: departure, handover, return (US-06.6,
 * US-06.7, US-06.8; FR-006..FR-008, FR-012).
 *
 * Mutations never retry on their own: a lost response is surfaced to the
 * screen as "not confirmed" and the person retries the SAME attempt (same
 * intent). Nothing is queued while offline.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  listReturnDiscrepancies,
  recordDeparture,
  recordHandover,
  recordReturn,
  type RecordDepartureInput,
  type RecordHandoverInput,
  type RecordReturnInput,
} from '@/lib/api/boarding/transitions';
import type { MutationIntent } from '@/lib/api/boarding/intent';
import { LEAVE_REQUESTS_KEY } from './use-leave-decision';

export const RETURN_DISCREPANCIES_KEY = ['boarding', 'return-discrepancies'] as const;

interface WithIntent<T> {
  input: T;
  intent: MutationIntent;
}

function useTransitionMutation<T>(run: (input: T, intent: MutationIntent) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, intent }: WithIntent<T>) => run(input, intent),
    retry: false,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: LEAVE_REQUESTS_KEY });
      void queryClient.invalidateQueries({ queryKey: RETURN_DISCREPANCIES_KEY });
    },
  });
}

export function useRecordDeparture() {
  return useTransitionMutation<RecordDepartureInput>(recordDeparture);
}

export function useRecordHandover() {
  return useTransitionMutation<RecordHandoverInput>(recordHandover);
}

export function useRecordReturn() {
  return useTransitionMutation<RecordReturnInput>(recordReturn);
}

/** Open return discrepancies; visible to the actors the server admits (bounded). */
export function useReturnDiscrepancies() {
  return useQuery({
    queryKey: RETURN_DISCREPANCIES_KEY,
    queryFn: () => listReturnDiscrepancies(),
    retry: false,
  });
}
