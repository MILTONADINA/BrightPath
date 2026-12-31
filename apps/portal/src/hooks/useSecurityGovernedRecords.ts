/**
 * Feature 33 FR-029/FR-030 portal hooks: draft, publish and read the school's
 * visitor entry procedure and retention policy. School and actor are
 * server-derived; every write sends a client `intent_id`, so a retried request
 * replays the one prior outcome. Lists are keyset pages.
 */
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { unwrapSecurityOps, type SecurityOpsKeysetPage } from '@/pages/support/security-ops/security-ops-types';

export type GovernedFamily = 'entry-procedures' | 'retention-policies';

export interface GovernedDraft {
  id: string;
  retention_class: string;
  reason: string;
  base_version: number;
  created_at: string;
  published?: boolean;
  required_fields?: string[];
  day_boundary_minutes?: number;
  record_kind?: string;
  period_days?: number;
}

export interface GovernedVersion extends Omit<GovernedDraft, 'reason' | 'base_version' | 'published'> {
  version: number;
}

const ROOT_KEY = ['security-ops', 'governed'] as const;
const PAGE_LIMIT = 25;
const base = (family: GovernedFamily) => `/security-ops/${family}`;

function useKeyset<T>(path: string, params: Record<string, string>, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...ROOT_KEY, path, params],
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get(path, {
        params: { ...params, limit: PAGE_LIMIT, ...(pageParam ? { cursor: pageParam } : {}) },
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

export function useGovernedDrafts(family: GovernedFamily) {
  return useKeyset<GovernedDraft>(`${base(family)}/drafts`, {});
}

/** The retention version list is read per record kind. */
export function useGovernedVersions(family: GovernedFamily, recordKind?: string) {
  const params: Record<string, string> = recordKind ? { record_kind: recordKind } : {};
  return useKeyset<GovernedVersion>(`${base(family)}/versions`, params);
}

export function useGovernedDraftCreate(family: GovernedFamily) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (body: Record<string, unknown> & { intent_id: string }) => {
      const res = await backendApi.post(`${base(family)}/drafts`, body);
      return unwrapSecurityOps<GovernedDraft>(res.data);
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ROOT_KEY }),
  });
}

export function useGovernedPublish(family: GovernedFamily) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ draftId, intentId, reason }: { draftId: string; intentId: string; reason: string }) => {
      const res = await backendApi.post(`${base(family)}/drafts/${encodeURIComponent(draftId)}/publish`, {
        intent_id: intentId,
        reason,
      });
      return unwrapSecurityOps<{ version: number }>(res.data);
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ROOT_KEY }),
  });
}
