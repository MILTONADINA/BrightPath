/**
 * POST /classes with its replay contract: one intent per filled form. The same
 * form content keeps its intent until the server has answered with success, so
 * a retry or a double submit cannot create a second class.
 */
import { backendApi } from './backendApi';

const unanswered = new Map<string, string>();

export async function postClass<T = unknown>(form: object) {
  const content = JSON.stringify(form);
  const intent = unanswered.get(content) ?? crypto.randomUUID();
  unanswered.set(content, intent);
  const response = await backendApi.post<T>(
    '/classes',
    { ...form, intent_id: intent },
    { headers: { 'Idempotency-Key': intent } },
  );
  unanswered.delete(content);
  return response;
}
