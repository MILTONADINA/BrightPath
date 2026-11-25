import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  contestParticipationIndicator,
  fetchParticipationIndicators,
  type ParticipationIndicatorQuery,
} from '@/lib/api/analytics';

const INDICATORS_KEY = 'participation_indicators';

/**
 * Participation indicators for one class window (US-63.1). Online-only: the
 * query is never persisted, and nothing runs until the teacher has picked a
 * class, a definition and a window.
 */
export function useParticipationIndicators(query: ParticipationIndicatorQuery | null) {
  return useQuery({
    queryKey: [INDICATORS_KEY, query],
    queryFn: () => fetchParticipationIndicators(query as ParticipationIndicatorQuery),
    enabled: query !== null,
    retry: false,
    gcTime: 0,
  });
}

/** Records a contest; the caller supplies one intent per contest attempt. */
export function useContestParticipationIndicator() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ valueId, reason, intentId }: { valueId: string; reason: string; intentId: string }) =>
      contestParticipationIndicator(valueId, reason, intentId),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: [INDICATORS_KEY] }); },
  });
}
