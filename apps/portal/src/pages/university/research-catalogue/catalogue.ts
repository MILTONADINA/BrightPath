import { backendApi } from '@/lib/api/backend-api-client';
import { newIntentId } from '@/lib/domain-persistence/intent-id';

// Feature 77 FR-001: candidates, not implied activations.
export const families = ['BP-RESEARCH-001', 'BP-TVET-COMPETENCY-001'] as const;
export interface Activation {
  id: string;
  family: string;
  profile_version: string;
  activated_at: string;
  reason: string | null;
  live: boolean;
  revoked_at: string | null;
  revoke_reason: string | null;
}
interface Page { items: Activation[]; next_cursor: string | null }
const path = (school: string) => `/university/research-catalogue/${encodeURIComponent(school)}/activations`;

// A live activation can be older than the first page. Keep the server's page
// boundaries and never report the live set from a partial or looping read.
export async function history(school: string, signal: AbortSignal) {
  const pages: Activation[][] = [];
  const seen = new Set<string>();
  let cursor: string | null = null;
  do {
    signal.throwIfAborted();
    const { data }: { data: Page } = await backendApi.get<Page>(path(school), {
      params: { limit: 100, ...(cursor ? { cursor } : {}) },
    });
    pages.push(data.items);
    cursor = data.next_cursor;
    if (cursor === null) break;
    if (!cursor || seen.has(cursor)) throw new Error('Incomplete catalogue');
    seen.add(cursor);
  } while (cursor);
  return pages;
}

export function activation(school: string, family: string, version: string, reason: string) {
  return { url: path(school), body: { family, profile_version: version.trim(), reason: reason.trim(), intent_id: newIntentId() } };
}
export function revocation(school: string, id: string, reason: string) {
  return { url: `${path(school)}/${encodeURIComponent(id)}/revoke`, body: { reason: reason.trim(), intent_id: newIntentId() } };
}
export type Change = ReturnType<typeof activation | typeof revocation>;
export function send({ url, body }: Change) {
  return backendApi.post(url, body, { headers: { 'Idempotency-Key': body.intent_id } });
}

export function statusOf(error: unknown) {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}
export const refused = 'Only the named approver can use this catalogue. Ask a school administrator to invite and name an approver.';
