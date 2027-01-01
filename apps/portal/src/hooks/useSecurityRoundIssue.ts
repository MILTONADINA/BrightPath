/** Feature 33 portal calls: the lists a round is issued from, and the issue. */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  unwrapSecurityOps,
  type SecurityOpsKeysetPage,
} from '@/pages/support/security-ops/security-ops-types';

export interface RoundChoice {
  id: string;
  checkpoint: string;
  round_time: string;
  school_recorded: boolean;
}

export interface RoundOfficer {
  id: string;
  name: string;
}

export interface RoundIssueBody {
  id: string;
  round_id: string;
  officer_id: string;
  window_start: string;
  window_end: string;
  required_checkpoints: string[];
  require_location_fix: boolean;
  require_capture_in_window: boolean;
  allow_late: boolean;
  reason_reference: string;
  evidence_reference: string;
}

const BASE = '/security-ops/round-appointments';

export function useRoundChoices() {
  return useInfiniteQuery({
    queryKey: ['security-ops', 'round-choices'],
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get(`${BASE}/rounds`, {
        params: { limit: 50, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return unwrapSecurityOps<SecurityOpsKeysetPage<RoundChoice>>(res.data);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last: SecurityOpsKeysetPage<RoundChoice>) =>
      last.has_more && last.next_cursor ? last.next_cursor : undefined,
    retry: false,
  });
}

export function useRoundOfficers() {
  return useQuery({
    queryKey: ['security-ops', 'round-officers'],
    queryFn: async () =>
      unwrapSecurityOps<{ data: RoundOfficer[] }>((await backendApi.get(`${BASE}/officers`)).data),
    retry: false,
  });
}

export function useIssueRound() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RoundIssueBody) =>
      backendApi.post(BASE, body, { headers: { 'Idempotency-Key': body.id } }),
    onSettled: () =>
      void qc.invalidateQueries({ queryKey: ['security-ops', 'round-appointments'] }),
  });
}
