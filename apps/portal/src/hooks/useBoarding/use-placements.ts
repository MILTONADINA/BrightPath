/**
 * Placement hooks (US-06.2, FR-002). The mutation never retries by itself and
 * never waits for reconnection (networkMode 'always'): placement is online
 * only, and a lost answer is shown as "not confirmed" for a same-intent retry
 * chosen by the user. No learner data goes into toasts or logs.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchPlacementHistoryPage,
  fetchPlacementRoomsPage,
  placeLearner,
  searchPlacementLearners,
  type PlaceLearnerInput,
  type PlacementRoom,
} from '@/lib/api/boarding/placements';
import type { CustodyIntent } from '@/components/boarding/custody/custody-request';
import { CUSTODY_READ_RETRY_DELAY_MS, custodyReadRetry } from './use-custody-dashboard';

const MAX_ROOM_PAGES = 5;

export function usePlacementRooms(dormitoryId: string | undefined) {
  return useQuery({
    queryKey: ['boarding-custody', 'placement-rooms', dormitoryId],
    queryFn: async (): Promise<PlacementRoom[]> => {
      const rooms: PlacementRoom[] = [];
      let after: string | undefined;
      for (let page = 0; page < MAX_ROOM_PAGES; page += 1) {
        const result = await fetchPlacementRoomsPage(dormitoryId as string, after);
        rooms.push(...result.rows);
        if (!result.nextCursor) break;
        after = result.nextCursor;
      }
      return rooms;
    },
    enabled: Boolean(dormitoryId),
    networkMode: 'always',
    retry: custodyReadRetry,
    retryDelay: CUSTODY_READ_RETRY_DELAY_MS,
  });
}

export function usePlacementHistory(dormitoryId?: string) {
  return useInfiniteQuery({
    queryKey: ['boarding-custody', 'placement-history', dormitoryId ?? null],
    queryFn: ({ pageParam }) => fetchPlacementHistoryPage(pageParam, dormitoryId || undefined),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    networkMode: 'always',
    retry: custodyReadRetry,
    retryDelay: CUSTODY_READ_RETRY_DELAY_MS,
  });
}

export function usePlacementLearnerSearch(search: string) {
  const term = search.trim();
  return useQuery({
    queryKey: ['boarding-custody', 'placement-learners', term],
    queryFn: () => searchPlacementLearners(term),
    enabled: term.length >= 2,
    networkMode: 'always',
    retry: custodyReadRetry,
    retryDelay: CUSTODY_READ_RETRY_DELAY_MS,
    staleTime: 30_000,
  });
}

export function usePlaceLearner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, intent }: { input: PlaceLearnerInput; intent: CustodyIntent }) =>
      placeLearner(input, intent),
    networkMode: 'always',
    retry: false,
    onSettled: () => {
      // Refresh capacity and history whatever the outcome: a refusal may mean
      // the room changed under the user.
      void queryClient.invalidateQueries({ queryKey: ['boarding-custody', 'placement-rooms'] });
      void queryClient.invalidateQueries({ queryKey: ['boarding-custody', 'placement-history'] });
      void queryClient.invalidateQueries({ queryKey: ['boarding-custody', 'dashboard'] });
    },
  });
}
