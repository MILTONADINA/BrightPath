/**
 * J130 (feature 33 FR-019): the pickers of the round appointment screen and
 * the appointment itself. School and approver are server-derived; `id` is the
 * client intent, so a retried request replays the one prior outcome.
 */
import { useRef } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { unwrapSecurityOps, type SecurityOpsKeysetPage } from '@/pages/support/security-ops/security-ops-types';

export interface RoundOption {
  id: string;
  label: string;
}

const ROOT_KEY = ['security-ops', 'round-appointment'] as const;

export function useRoundAppointmentOptions(kind: 'officer' | 'round') {
  return useInfiniteQuery({
    queryKey: [...ROOT_KEY, kind],
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get('/security-ops/round-appointment-options', {
        params: { kind, limit: 100, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return unwrapSecurityOps<SecurityOpsKeysetPage<RoundOption>>(res.data);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last: SecurityOpsKeysetPage<RoundOption>) =>
      last.has_more && last.next_cursor ? last.next_cursor : undefined,
    retry: false,
  });
}

/** One intent per wording: a retry of the same request replays it. */
export function useRoundAppoint() {
  const client = useQueryClient();
  const intent = useRef({ content: '', id: '' });
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const content = JSON.stringify(body);
      if (intent.current.content !== content) intent.current = { content, id: crypto.randomUUID() };
      const res = await backendApi.post('/security-ops/round-appointments', {
        ...body,
        id: intent.current.id,
      });
      return unwrapSecurityOps<{ id: string; replayed: boolean }>(res.data);
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ROOT_KEY }),
  });
}
