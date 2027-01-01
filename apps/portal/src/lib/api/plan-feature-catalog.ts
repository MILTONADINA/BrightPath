import { API_OPERATIONS as ops } from '@brightpath/shared/api';
import { z } from 'zod';
import { backendApi } from './backendApi';

const path = (operation: { path: string }) => operation.path.replace(/^\/api\/v1/, '');
const row = z.object({
  id: z.string().min(1), feature_key: z.string(), name: z.string(), description: z.string().nullable(),
  is_active: z.boolean(), reason: z.string(), drafted_by: z.string().min(1), drafted_at: z.string(),
  published_by: z.string().nullable(), published_at: z.string().nullable(), newest: z.boolean(),
});
const page = z.object({ operator_id: z.string().min(1), items: z.array(row), next_cursor: z.string().nullable() });

export type FeatureEntry = z.infer<typeof row>;
export type FeatureEntryDraft = {
  feature_key: string; name: string; description?: string; is_active: boolean; reason: string;
};

function payload(body: unknown) {
  return body && typeof body === 'object' && 'success' in body && 'data' in body ? body.data : body;
}

export async function listFeatureEntries(after?: string) {
  const { data } = await backendApi.get(path(ops.PlanFeatureCatalogController_list), { params: { cursor: after } });
  return page.parse(payload(data));
}

/** A draft, or the publication of another operator's draft by its id. */
export async function saveFeatureEntry(change: FeatureEntryDraft | string, intent: string) {
  const url = typeof change === 'string'
    ? path(ops.PlanFeatureCatalogController_publish).replace('{id}', change)
    : path(ops.PlanFeatureCatalogController_draft);
  const body = typeof change === 'string' ? { intent_id: intent } : { ...change, intent_id: intent };
  const { data } = await backendApi.post(url, body, {
    headers: { 'Idempotency-Key': intent, 'X-Request-Id': crypto.randomUUID() },
    ownOutcomeNotice: true,
  });
  return row.parse(payload(data));
}
