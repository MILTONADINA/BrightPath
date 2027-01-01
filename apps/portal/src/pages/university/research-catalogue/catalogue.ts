import { backendApi } from '@/lib/api/backend-api-client';
import { newIntentId } from '@/lib/domain-persistence/intent-id';

export interface Choice { family: string; profile_version: string | null }
const names: Readonly<Record<string, string>> = {
  'BP-RESEARCH-001': 'Research and supervision',
  'BP-TVET-COMPETENCY-001': 'Vocational competency',
};
export const familyName = (id: string) => names[id] ?? id;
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
interface Page { choices: Choice[]; items: Activation[]; next_cursor: string | null }
const path = (school: string) => `/university/research-catalogue/${encodeURIComponent(school)}/activations`;

/** Two families and single-use versions: a longer history is refused, never cut. */
const HISTORY_CEILING = 5000;

// A live activation can be older than the first page. Keep the server's page
// boundaries and never report the live set from a partial or looping read.
export async function history(school: string, signal: AbortSignal) {
  let choices: Choice[] = [];
  const pages: Activation[][] = [];
  const seen = new Set<string>();
  let read = 0;
  let cursor: string | null = null;
  do {
    signal.throwIfAborted();
    const { data }: { data: Page } = await backendApi.get<Page>(path(school), {
      params: { limit: 100, ...(cursor ? { cursor } : {}) },
    });
    if (!cursor) choices = data.choices;
    pages.push(data.items);
    read += data.items.length;
    if (read > HISTORY_CEILING) throw new Error('The catalogue history is too long to show');
    cursor = data.next_cursor;
    if (cursor === null) break;
    if (!cursor || seen.has(cursor)) throw new Error('Incomplete catalogue');
    seen.add(cursor);
  } while (cursor);
  return { pages, choices };
}

export interface Change { url: string; body: Record<string, string> & { intent_id: string } }

/** One intent for one content: a retry, a trimmed space or an undone edit keeps it. */
export function changesOf(school: string) {
  const intents = new Map<string, string>();
  const change = (url: string, content: Record<string, string>): Change => {
    const key = JSON.stringify([url, content]);
    const intent = intents.get(key) ?? newIntentId();
    intents.set(key, intent);
    return { url, body: { ...content, intent_id: intent } };
  };
  return {
    draft: (family: string, version: string, reason: string) =>
      change(`${path(school)}/drafts`, { family, profile_version: version.trim(), reason: reason.trim() }),
    activation: (family: string, version: string, reason: string) =>
      change(path(school), { family, profile_version: version.trim(), reason: reason.trim() }),
    revocation: (id: string, reason: string) =>
      change(`${path(school)}/${encodeURIComponent(id)}/revoke`, { reason: reason.trim() }),
  };
}
export function send({ url, body }: Change) {
  return backendApi.post(url, body, { headers: { 'Idempotency-Key': body.intent_id } });
}

export function statusOf(error: unknown) {
  return (error as { response?: { status?: number } } | null)?.response?.status;
}
export const refused = 'Only the named approver can use this catalogue. Ask a school administrator to invite and name an approver.';
