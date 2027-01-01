/** Feature 33 FR-017 portal calls: work-order type drafts and their publication. */
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  unwrapSecurityOps,
  type SecurityOpsKeysetPage,
} from '@/pages/support/security-ops/security-ops-types';

export interface WorkOrderTypeDraft {
  id: string;
  type_code: string;
  required_evidence_kinds: string[];
  base_version: number;
  revision: number;
  created_at: string;
}

const BASE = '/security-ops/work-order-types/drafts';
const ALL = ['security-ops'];

export function useWorkOrderTypeDrafts() {
  return useInfiniteQuery({
    queryKey: [...ALL, 'work-order-type-drafts'],
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get(BASE, {
        params: { limit: 25, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return unwrapSecurityOps<SecurityOpsKeysetPage<WorkOrderTypeDraft>>(res.data);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last: SecurityOpsKeysetPage<WorkOrderTypeDraft>) =>
      last.has_more && last.next_cursor ? last.next_cursor : undefined,
    retry: false,
  });
}

export function useDraftWorkOrderType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      intent_id: string;
      type_code: string;
      required_evidence_kinds: string[];
      expected_version: number;
    }) => backendApi.post(BASE, body, { headers: { 'Idempotency-Key': body.intent_id } }),
    onSettled: () => void qc.invalidateQueries({ queryKey: ALL }),
  });
}

export function usePublishWorkOrderType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ draftId, intent_id }: { draftId: string; intent_id: string }) =>
      backendApi.post(
        `${BASE}/${encodeURIComponent(draftId)}/publish`,
        { intent_id },
        { headers: { 'Idempotency-Key': intent_id } }
      ),
    onSettled: () => void qc.invalidateQueries({ queryKey: ALL }),
  });
}
