/**
 * One write of the subject option screens: one intent per filled form. The same
 * content keeps its intent until the server answers with success, so a lost
 * answer or a second press cannot record it twice.
 */
import { backendApi } from '@/lib/api/backendApi';

const unanswered = new Map<string, string>();
/** The writes that create a record: its id is the intent. */
const CREATES = new Set(['draft', 'select', 'propose']);

export async function submitOption(path: string, body: Record<string, unknown>) {
  const content = JSON.stringify([path, body]);
  const intent = unanswered.get(content) ?? crypto.randomUUID();
  unanswered.set(content, intent);
  await backendApi.post(
    `/subject-options/${path}`,
    { ...body, ...(CREATES.has(path) ? { id: intent } : {}), intent_id: intent },
    { headers: { 'Idempotency-Key': intent } },
  );
  unanswered.delete(content);
}
