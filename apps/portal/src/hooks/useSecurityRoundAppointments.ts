/** Feature 33 FR-019 portal calls: the school's round assignments and their revocation. */
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  unwrapSecurityOps,
  type SecurityOpsKeysetPage,
} from '@/pages/support/security-ops/security-ops-types';

export interface RoundAppointment {
  id: string;
  window_start: string;
  window_end: string;
  required_checkpoints: string[];
  revoked: boolean;
}

const BASE = '/security-ops/round-appointments';
const KEY = ['security-ops', 'round-appointments'];

export function useRoundAppointments() {
  return useInfiniteQuery({
    queryKey: KEY,
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get(BASE, {
        params: { limit: 25, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return unwrapSecurityOps<SecurityOpsKeysetPage<RoundAppointment>>(res.data);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last: SecurityOpsKeysetPage<RoundAppointment>) =>
      last.has_more && last.next_cursor ? last.next_cursor : undefined,
    retry: false,
  });
}

export function useRevokeRoundAppointment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      assignmentId,
      ...body
    }: {
      assignmentId: string;
      id: string;
      reason_reference: string;
      evidence_reference: string;
    }) =>
      backendApi.post(`${BASE}/${encodeURIComponent(assignmentId)}/revoke`, body, {
        headers: { 'Idempotency-Key': body.id },
      }),
    onSettled: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
}
