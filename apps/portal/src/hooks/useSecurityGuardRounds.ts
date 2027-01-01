/** Feature 33 portal calls: the schools a guard may record for, and the record. */
import { useMutation, useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { unwrapSecurityOps } from '@/pages/support/security-ops/security-ops-types';

const BASE = '/security-ops/guard-rounds';

export interface GuardRoundBody {
  id: string;
  checkpoint: string;
  status: 'clear' | 'issue';
  notes?: string;
}

export function useGuardRoundSchools() {
  return useQuery({
    queryKey: ['security-ops', 'guard-round-schools'],
    queryFn: async () =>
      unwrapSecurityOps<{ data: { id: string; name: string }[] }>(
        (await backendApi.get(`${BASE}/schools`)).data
      ),
    retry: false,
  });
}

export function useRecordGuardRound() {
  return useMutation({
    mutationFn: ({ schoolId, ...body }: GuardRoundBody & { schoolId: string }) =>
      backendApi.post(`${BASE}/schools/${encodeURIComponent(schoolId)}`, body, {
        headers: { 'Idempotency-Key': body.id },
      }),
  });
}
