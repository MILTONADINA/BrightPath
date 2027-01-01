/** Feature 33 FR-030 portal calls: retention policy drafts, versions and publication. */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  unwrapSecurityOps,
  type SecurityOpsKeysetPage,
} from '@/pages/support/security-ops/security-ops-types';

export type RecordKind = 'incident_evidence' | 'visitor_entry' | 'round_observation';

export interface RetentionDraft {
  id: string;
  record_kind: RecordKind;
  retention_class: string;
  period_days: number;
  reason: string;
  created_at: string;
  published?: boolean;
}

export interface RetentionVersion {
  id: string;
  version: number;
  retention_class: string;
  period_days: number;
}

const BASE = '/security-ops/retention-policies';
const KEY = ['security-ops', 'retention-policies'];

function usePage<T>(path: string, params: Record<string, string>) {
  return useInfiniteQuery({
    queryKey: [...KEY, path, params],
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get(`${BASE}/${path}`, {
        params: { limit: 25, ...params, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return unwrapSecurityOps<SecurityOpsKeysetPage<T>>(res.data);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last: SecurityOpsKeysetPage<T>) =>
      last.has_more && last.next_cursor ? last.next_cursor : undefined,
    retry: false,
  });
}

export const useRetentionDrafts = () => usePage<RetentionDraft>('drafts', {});

export const useRetentionVersions = (kind: RecordKind) =>
  usePage<RetentionVersion>('versions', { record_kind: kind });

export function useRetentionInForce(kind: RecordKind) {
  return useQuery({
    queryKey: [...KEY, 'in-force', kind],
    queryFn: async () =>
      unwrapSecurityOps<{ available: boolean; policy: RetentionVersion | null }>(
        (await backendApi.get(`${BASE}/in-force`, { params: { record_kind: kind } })).data
      ),
    retry: false,
  });
}

export interface RetentionDraftBody {
  intent_id: string;
  reason: string;
  record_kind: RecordKind;
  retention_class: string;
  period_days: number;
}

export function useDraftRetentionPolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: RetentionDraftBody) =>
      backendApi.post(`${BASE}/drafts`, body, { headers: { 'Idempotency-Key': body.intent_id } }),
    onSettled: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function usePublishRetentionPolicy() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ draftId, ...body }: { draftId: string; intent_id: string; reason: string }) =>
      backendApi.post(`${BASE}/drafts/${encodeURIComponent(draftId)}/publish`, body, {
        headers: { 'Idempotency-Key': body.intent_id },
      }),
    onSettled: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
}
