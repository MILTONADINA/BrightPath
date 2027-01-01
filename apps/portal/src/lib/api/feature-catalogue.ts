import { API_OPERATIONS as ops } from '@brightpath/shared/api';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { backendApi } from './backendApi';

const path = (operation: { path: string }) => operation.path.replace(/^\/api\/v1/, '');
const version = z.object({
  id: z.string().min(1), key: z.string(), version: z.number(),
  latest: z.boolean(), price_minor: z.string().nullable(), currency: z.string().nullable(),
  action: z.enum(['OFFER', 'RETIRE']), name: z.string(), description: z.string().nullable(),
  kind: z.string(), reason: z.string(), drafted_by: z.string().min(1), drafted_at: z.string(),
  published_by: z.string().nullable(), published_at: z.string().nullable(),
});
const page = z.object({
  operator_id: z.string().min(1), items: z.array(version), next_cursor: z.string().nullable(),
});

export type CatalogueVersion = z.infer<typeof version>;
export type CatalogueDraft = {
  price_minor?: string; currency?: string;
  action: 'OFFER' | 'RETIRE'; key: string; name?: string; description?: string; kind?: string; reason: string;
};

function payload(body: unknown) {
  return body && typeof body === 'object' && 'success' in body && 'data' in body ? body.data : body;
}

export async function listCatalogue(after?: string) {
  const { data } = await backendApi.get(path(ops.FeatureCatalogueController_list), { params: { cursor: after } });
  return page.parse(payload(data));
}

/** A string publishes that draft; anything else drafts a new version. */
export async function saveCatalogue(change: CatalogueDraft | string, intent: string) {
  const publish = typeof change === 'string';
  const url = publish
    ? path(ops.FeatureCatalogueController_publish).replace('{id}', encodeURIComponent(change))
    : path(ops.FeatureCatalogueController_draft);
  const { data } = await backendApi.post(url, publish ? { intent_id: intent } : { ...change, intent_id: intent }, {
    headers: { 'Idempotency-Key': intent, 'X-Request-Id': crypto.randomUUID() },
    ownOutcomeNotice: true,
  });
  const result = version.parse(payload(data));
  if (publish && (result.id !== change || !result.published_by)) throw new Error('Publication not confirmed');
  return result;
}

export function catalogueError(error: unknown, writing = false): string {
  const response = isAxiosError(error) ? error.response : undefined;
  const failure = response?.data?.error ?? response?.data;
  const codes = [failure?.code, failure?.message];
  if (codes.some(code => typeof code === 'string' && code.startsWith('SAAS.FEATURE.PRICE_REQUIRED:'))) {
    return 'Add a base price and currency in a new draft before publishing.';
  }
  if (codes.includes('SAAS.FEATURE.SECOND_OPERATOR_REQUIRED')) return 'A different operator must publish this draft.';
  if (codes.includes('SAAS.FEATURE.CONFLICT')) return 'The change conflicts with the catalogue. A newer version may be published, or the feature is not offered. Refresh and check.';
  switch (response?.status) {
    case 400: return 'Check the name, kind and reason. Supply both price and currency, or neither.';
    case 401: return 'Sign in again to continue.';
    case 403: return 'You do not have this duty, or verification was not completed.';
    case 429: return 'Too many requests. Wait a moment before trying again.';
    default: return writing ? 'The result is unknown. Retry without editing to keep the same request.' : 'The feature catalogue is unavailable. Try again.';
  }
}
