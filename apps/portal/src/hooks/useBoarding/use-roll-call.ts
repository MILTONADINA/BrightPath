/**
 * Roll-call hooks (US-06.4, FR-004). Marks live only in component state until
 * submitted; nothing is written to device storage and nothing is queued.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchRollCall,
  openRollCall,
  submitRollCall,
  type RollCallStatus,
} from '@/lib/api/boarding/roll-calls';
import type { CustodyIntent } from '@/components/boarding/custody/custody-request';
import { CUSTODY_READ_RETRY_DELAY_MS, custodyReadRetry } from './use-custody-dashboard';

export function useRollCall(rollCallId: string | null) {
  return useQuery({
    queryKey: ['boarding-custody', 'roll-call', rollCallId],
    queryFn: () => fetchRollCall(rollCallId as string),
    enabled: Boolean(rollCallId),
    networkMode: 'always',
    retry: custodyReadRetry,
    retryDelay: CUSTODY_READ_RETRY_DELAY_MS,
    // A roster is safety information: never show a stale cached copy as current.
    staleTime: 0,
    gcTime: 0,
  });
}

export function useOpenRollCall() {
  return useMutation({
    mutationFn: ({
      input,
      intent,
    }: {
      input: { dormitory_id: string; roll_date: string };
      intent: CustodyIntent;
    }) => openRollCall(input, intent),
    networkMode: 'always',
    retry: false,
  });
}

export function useSubmitRollCall() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      rollCallId,
      input,
      intent,
    }: {
      rollCallId: string;
      input: { base_version: number; entries: { learner_id: string; status: RollCallStatus }[] };
      intent: CustodyIntent;
    }) => submitRollCall(rollCallId, input, intent),
    networkMode: 'always',
    retry: false,
    onSettled: (_data, _error, variables) => {
      // STALE_ROSTER keeps both versions on the server: reload to show them.
      void queryClient.invalidateQueries({
        queryKey: ['boarding-custody', 'roll-call', variables.rollCallId],
      });
    },
  });
}
