import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchSupportCueQueue,
  reviewSupportCue,
  type SupportCueReviewOutcome,
} from '@/lib/api/analytics';

const QUEUE_KEY = 'support_cue_queue';

/** Open support cues for the caller's school; online-only, no offline cache. */
export function useSupportCueQueue() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return useQuery({
    queryKey: [QUEUE_KEY, profile?.tenant_id, organizationId],
    queryFn: () => fetchSupportCueQueue(organizationId as string),
    enabled: !!profile?.tenant_id && !!organizationId,
    retry: false,
  });
}

export function useReviewSupportCue() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      cueId,
      outcome,
      intentId = crypto.randomUUID(),
      note,
    }: {
      cueId: string;
      outcome: SupportCueReviewOutcome;
      intentId?: string;
      note?: string;
    }) => reviewSupportCue(cueId, outcome, intentId, note),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: [QUEUE_KEY] }); },
  });
}
