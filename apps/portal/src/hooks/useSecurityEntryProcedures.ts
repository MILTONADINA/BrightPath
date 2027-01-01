/**
 * Feature 33 FR-029 portal calls: visitor entry procedure drafts, versions and
 * the version in force. School, actor and time are server-derived.
 */
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import {
  unwrapSecurityOps,
  type SecurityOpsKeysetPage,
} from '@/pages/support/security-ops/security-ops-types';

export type EntryField = 'id_document_number' | 'phone' | 'email';

export interface EntryProcedureDraft {
  id: string;
  required_fields: EntryField[];
  retention_class: string;
  day_boundary_minutes: number;
  reason: string;
  created_at: string;
  published?: boolean;
}

export interface EntryProcedureInForce {
  available: boolean;
  procedure: null | {
    version: number;
    required_fields: EntryField[];
    retention_class: string;
    day_boundary_minutes: number;
  };
}

const BASE = '/security-ops/entry-procedures';
const KEY = ['security-ops', 'entry-procedures'];

export function useEntryProcedureInForce() {
  return useQuery({
    queryKey: [...KEY, 'in-force'],
    queryFn: async () =>
      unwrapSecurityOps<EntryProcedureInForce>((await backendApi.get(`${BASE}/in-force`)).data),
    retry: false,
  });
}

export function useEntryProcedureDrafts() {
  return useInfiniteQuery({
    queryKey: [...KEY, 'drafts'],
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get(`${BASE}/drafts`, {
        params: { limit: 25, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return unwrapSecurityOps<SecurityOpsKeysetPage<EntryProcedureDraft>>(res.data);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last: SecurityOpsKeysetPage<EntryProcedureDraft>) =>
      last.has_more && last.next_cursor ? last.next_cursor : undefined,
    retry: false,
  });
}

export interface EntryProcedureDraftBody {
  intent_id: string;
  reason: string;
  required_fields: EntryField[];
  retention_class: string;
  day_boundary_minutes: number;
}

export function useDraftEntryProcedure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: EntryProcedureDraftBody) =>
      backendApi.post(`${BASE}/drafts`, body, { headers: { 'Idempotency-Key': body.intent_id } }),
    onSettled: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function usePublishEntryProcedure() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ draftId, ...body }: { draftId: string; intent_id: string; reason: string }) =>
      backendApi.post(`${BASE}/drafts/${encodeURIComponent(draftId)}/publish`, body, {
        headers: { 'Idempotency-Key': body.intent_id },
      }),
    onSettled: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
}
