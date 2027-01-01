import { backendApi } from '@/lib/api/backend-api-client';
import { newIntentId } from '@/lib/domain-persistence/intent-id';

/** A duty the server offers, by the name a school sees. */
export interface Duty { id: string; label: string; group: string }
export interface Pair { operation_a: string; operation_b: string }
interface Draft { base_version: number; reason: string; pairs: Pair[] }
export interface Rule extends Draft {
  id: string;
  drafted_by: string;
  drafted_at: string;
  approval: { approved_by: string } | null;
  publication: { version_no: number; effective_from: string } | null;
}
export interface DraftPage { duties: Duty[]; historical_duties?: Duty[]; current_version: number; next_cursor: string | null; items: Rule[] }

const path = (school: string | null) => `/access/duty-rules/${school ? 'school' : 'platform'}/drafts`;
const scope = (school: string | null) => school ? { organization_id: school } : {};

export async function loadDrafts(school: string | null, cursor?: string) {
  const { data } = await backendApi.get<DraftPage>(path(school), { params: { ...scope(school), cursor, take: 20 } });
  return data;
}

function canonicalPairs(pairs: Pair[]) {
  const unique = new Map<string, Pair>();
  for (const pair of pairs) {
    const [operation_a, operation_b] = [pair.operation_a, pair.operation_b].sort();
    unique.set(`${operation_a} ${operation_b}`, { operation_a, operation_b });
  }
  return [...unique.keys()].sort().map(key => unique.get(key)!);
}

export function dutyIntent(ids: Map<string, string>, actor: string, school: string | null, suffix: string, draft?: Draft) {
  const content = draft ? { base_version: draft.base_version, pairs: canonicalPairs(draft.pairs), reason: draft.reason.trim() } : {};
  const url = path(school) + suffix;
  const identity = JSON.stringify([actor, school, url, content]);
  const intent = ids.get(identity) ?? newIntentId();
  ids.set(identity, intent);
  return { url, body: { ...scope(school), ...content, intent_id: intent } };
}

export async function sendDuty({ url, body }: ReturnType<typeof dutyIntent>) {
  await backendApi.post(url, body, { headers: { 'Idempotency-Key': body.intent_id } });
}
