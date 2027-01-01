import { API_OPERATIONS as ops } from '@brightpath/shared/api';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { backendApi } from './backendApi';

const path = (operation: { path: string }) => operation.path.replace(/^\/api\/v1/, '');
const instant = z.string().refine(value => Number.isFinite(Date.parse(value)));
const fields = z.object({
  plan_tier: z.string(), feature_key: z.string(), is_enabled: z.boolean(),
  limit_value: z.number().nullable(), effective_at: instant, reason: z.string(),
});
const version = fields.extend({
  id: z.string().min(1), drafted_by: z.string().min(1), drafted_at: instant,
  version: z.number().nullable(), published_by: z.string().nullable(), published_at: instant.nullable(),
  superseded: z.boolean().optional(),
});
const cursor = z.string().nullable();
const page = z.object({ operator_id: z.string().min(1), items: z.array(version), next_cursor: cursor });
const choices = z.object({
  items: z.array(z.object({ value: z.string(), name: z.string() })), next_cursor: cursor,
});
const owner = z.object({ contract: z.object({
  school: z.string(), plan_code: z.string().min(1), status: z.string(),
  features: z.array(z.string()), features_next: cursor,
  started_at: instant, expires_at: instant, in_force: z.boolean(),
}).nullable() });

export type Draft = z.infer<typeof fields>;
export type FeatureVersion = z.infer<typeof version>;
export type ChoiceKind = 'plan' | 'feature';

function payload(body: unknown) {
  return body && typeof body === 'object' && 'success' in body && 'data' in body ? body.data : body;
}

export async function readContract(after?: string) {
  const { data } = await backendApi.get(path(ops.OwnerContractController_read), {
    params: { features_after: after },
  });
  return owner.parse(payload(data)).contract;
}

export async function listFeatures(after?: string) {
  const { data } = await backendApi.get(path(ops.PlanEntitlementController_list), { params: { cursor: after } });
  return page.parse(payload(data));
}

export async function listChoices(kind: ChoiceKind, after?: string) {
  const { data } = await backendApi.get(path(ops.PlanEntitlementController_choices), {
    params: { kind, cursor: after, limit: 100 },
  });
  return choices.parse(payload(data));
}

export async function readFeature(id: string) {
  const { data } = await backendApi.get(path(ops.PlanEntitlementController_read).replace('{id}', encodeURIComponent(id)));
  return version.parse(payload(data));
}

export async function saveFeature(change: Draft | string, intent: string) {
  const publish = typeof change === 'string';
  const url = publish ? path(ops.PlanEntitlementController_publish).replace('{id}', encodeURIComponent(change))
    : path(ops.PlanEntitlementController_draft);
  const body = publish ? { intent_id: intent } : { ...change, intent_id: intent };
  const { data } = await backendApi.post(url, body, {
    headers: { 'Idempotency-Key': intent, 'X-Request-Id': crypto.randomUUID() },
    ownOutcomeNotice: true,
  });
  const result = version.parse(payload(data));
  if (publish && (result.id !== change || !result.published_by)) throw new Error('Publication not confirmed');
  return result;
}

export function planError(error: unknown, writing = false): string {
  const response = isAxiosError(error) ? error.response : undefined;
  const failure = response?.data?.error ?? response?.data;
  const message = failure?.message;
  const codes = [failure?.code, message];
  if (codes.includes('SAAS.ENTITLEMENT.SECOND_OPERATOR_REQUIRED')) return 'A different operator must publish this draft.';
  if (codes.includes('AUTH.ELEVATION.REQUIRED')) return 'Verification was not completed. Try again to continue.';
  if (codes.includes('SAAS.ENTITLEMENT.NOT_FOUND')) return 'This draft could not be found. Refresh the list.';
  const missing = codes.find(code => typeof code === 'string' && code.startsWith('SAAS.FEATURE.PRICE_REQUIRED: '));
  if (missing) return `${String(missing).split(': ').slice(1).join(': ')}: no price yet or no longer available.`;
  if (codes.includes('SAAS.ENTITLEMENT.CONFLICT')) return 'The change conflicts with the catalogue. Check the approved pricing, active plan and effective time, then refresh for newer publications.';
  if (response && response.status < 500 && typeof message === 'string' && /[a-z] [a-z]/i.test(message)) return message;
  switch (response?.status) {
    case 400: return 'Check the feature, limit, effective time and reason.';
    case 401: return 'Sign in again to continue.';
    case 403: return 'You do not have permission for this action. Check your access and second factor.';
    case 404: return 'This record is no longer available. Refresh and try again.';
    case 409: return 'The catalogue changed or this request conflicts with another change. Refresh and review the latest version.';
    case 429: return 'Too many requests. Wait a moment before trying again.';
    default: return writing ? 'The result is unknown. Retry without editing to keep the same request.' : 'Plan information is unavailable. Try again.';
  }
}
