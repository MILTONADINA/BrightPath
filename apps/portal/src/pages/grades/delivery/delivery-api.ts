/**
 * Feature 31 FR-051 portal reads and writes for report-card delivery. School and
 * actor are server-derived; every write sends a client `intent_id`.
 */
import { useRef } from 'react';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';

export const DELIVERY_BASE = '/report-cards/deliveries';
const ROOT_KEY = ['report-card-deliveries'] as const;
const PAGE_LIMIT = 25;

export interface DeliveryPolicy {
  id: string;
  channels: string[];
  recipient_relationships: string[];
  effective_from: string;
  effective_to: string | null;
  version_no?: number;
}
export interface DeliveryObservation {
  id: string;
  channel: string;
  state: string;
  failure_code: string | null;
  recorded_at: string;
}
export interface ReportCardIssueRow {
  id: string;
  template_id: string;
  locale: string;
  content_digest?: string;
  superseded_by_id?: string | null;
}
export interface GuardianRow {
  id: string;
  first_name: string;
  last_name: string;
}

export function unwrap<T>(body: unknown): T {
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export function useDeliveryList<T>(path: string, params: Record<string, string> = {}, enabled = true) {
  return useInfiniteQuery({
    queryKey: [...ROOT_KEY, path, params],
    queryFn: async ({ pageParam }: { pageParam: string | null }) => {
      const res = await backendApi.get(path, {
        params: { ...params, limit: PAGE_LIMIT, ...(pageParam ? { cursor: pageParam } : {}) },
      });
      return unwrap<{ items: T[]; next_cursor: string | null }>(res.data);
    },
    initialPageParam: null as string | null,
    getNextPageParam: (last: { next_cursor: string | null }) => last.next_cursor ?? undefined,
    retry: false,
    enabled,
  });
}

/** One intent per wording: a retry of the same request replays it. */
export function useDeliveryWrite(path: string) {
  const client = useQueryClient();
  const intent = useRef({ content: '', id: '' });
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const content = JSON.stringify(body);
      if (intent.current.content !== content) intent.current = { content, id: crypto.randomUUID() };
      const res = await backendApi.post(path, { ...body, intent_id: intent.current.id });
      return unwrap<unknown>(res.data);
    },
    onSuccess: () => void client.invalidateQueries({ queryKey: ROOT_KEY }),
  });
}
