import { API_OPERATIONS as ops } from '@brightpath/shared/api';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { backendApi } from './backendApi';

const path = (operation: { path: string }) => operation.path.replace(/^\/api\/v1/, '');
const text = z.string().nullable();
const line = z.object({
  label: z.string().optional(),
  min_units: z.number().optional(),
  max_units: z.number().optional(),
  amount: z.string().optional(),
  rate: z.string().optional(),
});
const version = z.object({
  id: z.string().min(1),
  kind: z.enum(['PARAMETER', 'ADDON', 'PRICING_RULE']),
  key: z.string(),
  version: z.number(),
  action: z.enum(['OFFER', 'RETIRE']),
  name: z.string(),
  description: text,
  unit: text,
  price: text,
  currency: text,
  lines: z.array(line),
  latest: z.boolean(),
  reason: z.string(),
  drafted_by: z.string().min(1),
  drafted_at: z.string(),
  published_by: text,
  published_at: text,
});
const page = z.object({
  operator_id: z.string().min(1),
  items: z.array(version),
  next_cursor: z.string().nullable(),
});

export type PriceKind = z.infer<typeof version>['kind'];
export type PriceLine = z.infer<typeof line>;
export type PriceVersion = z.infer<typeof version>;
export type PriceDraft = {
  kind: PriceKind;
  action: 'OFFER' | 'RETIRE';
  key: string;
  reason: string;
  name?: string;
  description?: string;
  unit?: string;
  price?: string;
  currency?: string;
  lines?: PriceLine[];
};

function payload(body: unknown) {
  return body && typeof body === 'object' && 'success' in body && 'data' in body ? body.data : body;
}

export async function listPriceVersions(kind: PriceKind, after?: string) {
  const { data } = await backendApi.get(path(ops.PriceCatalogueController_list), {
    params: { kind, cursor: after },
  });
  return page.parse(payload(data));
}

/** A string publishes that draft; anything else drafts a new version. */
export async function savePriceVersion(change: PriceDraft | string, intent: string) {
  const publish = typeof change === 'string';
  const url = publish
    ? path(ops.PriceCatalogueController_publish).replace('{id}', encodeURIComponent(change))
    : path(ops.PriceCatalogueController_draft);
  const { data } = await backendApi.post(
    url,
    publish ? { intent_id: intent } : { ...change, intent_id: intent },
    {
      headers: { 'Idempotency-Key': intent, 'X-Request-Id': crypto.randomUUID() },
      ownOutcomeNotice: true,
    }
  );
  const result = version.parse(payload(data));
  if (publish && (result.id !== change || !result.published_by))
    throw new Error('Publication not confirmed');
  return result;
}

export function priceCatalogueError(error: unknown, writing = false): string {
  const response = isAxiosError(error) ? error.response : undefined;
  const failure = response?.data?.error ?? response?.data;
  const codes = [failure?.code, failure?.message];
  if (codes.includes('SAAS.CATALOGUE.SECOND_OPERATOR_REQUIRED'))
    return 'A different operator must publish this draft.';
  if (codes.includes('SAAS.CATALOGUE.SHAPE'))
    return 'Check the ranges and levels. They must not overlap or repeat.';
  if (codes.includes('SAAS.CATALOGUE.CONFLICT'))
    return 'The change conflicts with the catalogue. Refresh and check the newest version.';
  switch (response?.status) {
    case 400:
      return 'Check the fields and try again.';
    case 401:
      return 'Sign in again to continue.';
    case 403:
      return 'You do not have this duty, or verification was not completed.';
    case 429:
      return 'Too many requests. Wait a moment before trying again.';
    default:
      return writing
        ? 'The result is unknown. Retry without editing to keep the same request.'
        : 'The price catalogue is unavailable. Try again.';
  }
}
