import { useRef } from 'react';
import { backendApi } from '@/lib/api/backend-api-client';
import { newIntentId } from '@/lib/domain-persistence/intent-id';

/** Local projection of redirect-allowlist-lifecycle.dto.ts; generated clients are not modified. */
export const SURFACES = [
  { value: 'portal', label: 'Web portal' },
  { value: 'marketing', label: 'Marketing website' },
  { value: 'api', label: 'API' },
  { value: 'native', label: 'Mobile apps' },
] as const;
export type Surface = (typeof SURFACES)[number]['value'];

export interface DraftView {
  id: string;
  surface: Surface;
  origins: string[];
  base_version: number;
  reason: string;
  created_at: string;
}
export interface VersionView {
  id: string;
  draft_id: string;
  version: number;
  reason: string;
  published_at: string;
}
export interface InForceView {
  available: boolean;
  origins: string[] | null;
}
export interface Page<T> {
  data: T[];
  has_more: boolean;
  next_cursor: string | null;
}

const BASE = '/platform/redirect-allowlist';

export async function fetchInForce(surface: Surface) {
  return (await backendApi.get<InForceView>(`${BASE}/in-force`, { params: { surface } })).data;
}

export async function fetchDrafts(surface: Surface, cursor: string | null) {
  return (await backendApi.get<Page<DraftView>>(`${BASE}/drafts`, {
    params: { surface, ...(cursor ? { cursor } : {}) },
  })).data;
}

export async function fetchVersions(surface: Surface, cursor: string | null) {
  return (await backendApi.get<Page<VersionView>>(`${BASE}/versions`, {
    params: { surface, ...(cursor ? { cursor } : {}) },
  })).data;
}

export type Write =
  | { kind: 'draft'; body: { intent_id: string; reason: string; surface: Surface; origins: string[] } }
  | { kind: 'publish'; draftId: string; body: { intent_id: string; reason: string; base_version: number } }
  | { kind: 'end'; body: { intent_id: string; reason: string; surface: Surface; origin: string } };

export async function sendWrite(write: Write) {
  const url = write.kind === 'draft' ? `${BASE}/drafts`
    : write.kind === 'end' ? `${BASE}/endings`
    : `${BASE}/drafts/${encodeURIComponent(write.draftId)}/publish`;
  await backendApi.post(url, write.body, { headers: { 'Idempotency-Key': write.body.intent_id } });
}

/** One intent per distinct request, also after an edit is undone. */
export function useIntent() {
  const issued = useRef(new Map<string, string>());
  return (content: unknown) => {
    const key = JSON.stringify(content);
    const id = issued.current.get(key) ?? newIntentId();
    issued.current.set(key, id);
    return id;
  };
}

const codeOf = (error: unknown) =>
  (error as { response?: { data?: { error?: { code?: string } } } } | null)?.response?.data?.error?.code;

export function isNotOffered(error: unknown): boolean {
  const code = codeOf(error);
  return code === 'RELEASE_AUTHORITY_UNAVAILABLE' || code === 'RELEASE.OPERATION.DISABLED';
}

const REFUSALS: Record<string, string> = {
  'AUTH.ELEVATION.REQUIRED': 'Verification was not completed. Nothing was changed.',
  'SECURITY.VERSION.SELF_APPROVAL': 'A different operator must publish this draft.',
  'SECURITY.VERSION.OPERATOR_REQUIRED': 'Platform operator access is required.',
  'SECURITY.VERSION.STALE': 'A newer version, draft or ending exists. Read the lists and save a new draft.',
  'SECURITY.VERSION.ALREADY_PUBLISHED': 'This draft has already been published.',
  'SECURITY.VERSION.INVALID': 'Every entry must be an exact address: scheme, host and port, with no path or wildcard. The product own address cannot be ended.',
};

export function writeError(error: unknown): string {
  const code = codeOf(error);
  return (code && REFUSALS[code]) || 'The outcome could not be confirmed. Send the same details again.';
}
