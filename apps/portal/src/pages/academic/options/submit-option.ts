/**
 * One write of the subject option screens: one intent per filled form. The same
 * content keeps its intent until the server answers with success, so a lost
 * answer, a step-up, a trimmed space or an undone edit cannot record it twice.
 * Another school is other content and gets its own intent.
 */
import { backendApi } from '@/lib/api/backendApi';

const unanswered = new Map<string, string>();
/** The writes that create a record: its id is the intent. */
const CREATES = new Set(['draft', 'select', 'propose']);

/** The form as the server reads it: text trimmed, lists and fields in one order. */
function settled(value: unknown): unknown {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value))
    return value
      .map(settled)
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, settled(item)])
    );
  return value;
}

export async function submitOption(path: string, form: Record<string, unknown>) {
  const body = settled(form) as Record<string, unknown>;
  const content = JSON.stringify([path, body]);
  const intent = unanswered.get(content) ?? crypto.randomUUID();
  unanswered.set(content, intent);
  await backendApi.post(
    `/subject-options/${path}`,
    { ...body, ...(CREATES.has(path) ? { id: intent } : {}), intent_id: intent },
    { headers: { 'Idempotency-Key': intent } }
  );
  unanswered.delete(content);
}
