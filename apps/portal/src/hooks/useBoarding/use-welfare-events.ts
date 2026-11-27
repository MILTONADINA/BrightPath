/**
 * Confidential welfare support event hooks (US-06.9, FR-009, FR-012).
 *
 * No toast, console line, analytics event or client audit call is made here:
 * welfare content must not leave the restricted screen. Query results are not
 * kept after the screen unmounts (gcTime 0) so a shared device does not hold
 * welfare detail in the query cache.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  listWelfareEvents,
  recordWelfareEvent,
  type RecordWelfareEventInput,
} from '@/lib/api/boarding/welfare-events';
import type { MutationIntent } from '@/lib/api/boarding/intent';

export const WELFARE_EVENTS_KEY = ['boarding', 'welfare-events'] as const;

export function useWelfareEvents(learnerId: string | null, after?: string) {
  return useQuery({
    queryKey: [...WELFARE_EVENTS_KEY, learnerId, after ?? 'first'],
    queryFn: () => listWelfareEvents({ learnerId: learnerId as string, after }),
    enabled: learnerId !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export function useRecordWelfareEvent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, intent }: { input: RecordWelfareEventInput; intent: MutationIntent }) =>
      recordWelfareEvent(input, intent),
    retry: false,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: WELFARE_EVENTS_KEY });
    },
  });
}
