/** J126: the platform schema variant catalogue (feature 24 SV-1, SV-2). Online only. */
import { backendApi } from './backendApi';
import { intentHeaders, readCustodyPage, type CustodyIntent } from '@/components/boarding/custody/custody-request';

const BASE = '/platform/institution-schema-variants';

export interface VariantDraft {
  id: string;
  kind: string;
  code: string;
  name: string;
  version: string;
  institution_types: string[];
  availability: string;
  effective_from: string;
  reason: string;
}

export interface VariantPublication {
  id: string;
  variant_id: string;
  draft_id: string;
  kind: string;
  code: string;
  effective_from: string;
  decision_ref: string;
}

async function page<T>(path: string, after?: string) {
  const response = await backendApi.get(path, { params: { limit: 25, ...(after ? { after } : {}) } });
  return readCustodyPage<T>(response);
}

export const fetchVariantDrafts = (after?: string) => page<VariantDraft>(`${BASE}/drafts`, after);
export const fetchVariantPublications = (after?: string) => page<VariantPublication>(BASE, after);

export async function draftVariant(body: Record<string, unknown>, intent: CustodyIntent): Promise<void> {
  await backendApi.post(`${BASE}/drafts`, { ...body, intent_id: intent.idempotencyKey }, intentHeaders(intent));
}

export async function publishVariant(draftId: string, decisionRef: string, intent: CustodyIntent): Promise<void> {
  await backendApi.post(
    `${BASE}/drafts/${encodeURIComponent(draftId)}/publish`,
    { decision_ref: decisionRef, intent_id: intent.idempotencyKey },
    intentHeaders(intent),
  );
}
