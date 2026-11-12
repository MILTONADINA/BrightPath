/**
 * Physical occupancy hooks (US-06.3, FR-003, FR-013). Reads are cursor-paged
 * (<= 100 per page); the observation mutation is online only, never retried
 * automatically and never queued.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchDormitoryOccupancyPage,
  fetchPlacedLearnerNames,
  recordOccupancyObservation,
  type RecordObservationInput,
} from '@/lib/api/boarding/occupancy';
import type { CustodyIntent } from '@/components/boarding/custody/custody-request';
import { CUSTODY_READ_RETRY_DELAY_MS, custodyReadRetry } from './use-custody-dashboard';

export function useDormitoryOccupancy(dormitoryId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['boarding-custody', 'occupancy', dormitoryId],
    queryFn: ({ pageParam }) => fetchDormitoryOccupancyPage(dormitoryId as string, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: Boolean(dormitoryId),
    networkMode: 'always',
    retry: custodyReadRetry,
    retryDelay: CUSTODY_READ_RETRY_DELAY_MS,
  });
}

/**
 * Learner display names. A failure here is not an error state for the page:
 * the screen falls back to a short reference and never guesses a name.
 */
export function usePlacedLearnerNames(enabled = true) {
  return useQuery({
    queryKey: ['boarding-custody', 'placed-learner-names'],
    queryFn: fetchPlacedLearnerNames,
    enabled,
    networkMode: 'always',
    retry: false,
    staleTime: 60_000,
  });
}

export function useRecordObservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, intent }: { input: RecordObservationInput; intent: CustodyIntent }) =>
      recordOccupancyObservation(input, intent),
    networkMode: 'always',
    retry: false,
    onSettled: () => {
      // UNCERTAIN_STATE is stored too, so refresh after every outcome.
      void queryClient.invalidateQueries({ queryKey: ['boarding-custody', 'occupancy'] });
      void queryClient.invalidateQueries({ queryKey: ['boarding-custody', 'dashboard'] });
    },
  });
}
