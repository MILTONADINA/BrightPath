/**
 * Feature 33 AC-J132-2 and AC-J133-2 portal calls: work-order type versions
 * and one order's site-safety decisions. School and actor are server-derived.
 */
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  unwrapSecurityOps,
  type SecurityOpsKeysetPage,
} from '@/pages/support/security-ops/security-ops-types';

export interface WorkOrderTypeVersion {
  id: string;
  type_code: string;
  version: number;
  required_evidence_kinds: string[];
  created_at: string;
}

export interface SafetyDecision {
  id: string;
  work_order_id: string;
  decision: 'site_safe' | 'not_safe';
  recorded_at: string;
}

const PAGE_LIMIT = 25;

function useKeyset<T>(path: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: ['security-ops', 'facilities', path],
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get(path, {
        params: { limit: PAGE_LIMIT, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return unwrapSecurityOps<SecurityOpsKeysetPage<T>>(res.data);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last: SecurityOpsKeysetPage<T>) =>
      last.has_more && last.next_cursor ? last.next_cursor : undefined,
    retry: false,
    enabled,
  });
}

export function useWorkOrderTypes() {
  return useKeyset<WorkOrderTypeVersion>('/security-ops/work-order-types');
}

const safetyPath = (orderId: string) =>
  `/security-ops/work-orders/${encodeURIComponent(orderId)}/safety-decisions`;

export function useSafetyDecisions(orderId: string | null) {
  return useKeyset<SafetyDecision>(safetyPath(orderId ?? ''), orderId !== null);
}

/** FR-018: append the next decision; the history is read again either way. */
export function useRecordSafetyDecision(orderId: string) {
  const qc = useQueryClient();
  const path = safetyPath(orderId);
  return useMutation({
    mutationFn: (body: {
      id: string;
      decision: SafetyDecision['decision'];
      supersedes_id?: string;
    }) => backendApi.post(path, body, { headers: { 'Idempotency-Key': body.id } }),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['security-ops', 'facilities', path] }),
  });
}
