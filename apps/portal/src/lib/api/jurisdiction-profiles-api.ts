/** Jurisdiction profiles (audit J127, feature 24 JP-1, JP-2): platform operators. */
import { backendApi } from '@/lib/api/backend-api-client';

export interface JurisdictionDraft {
  id: string;
  country_code: string;
  matrix_version: string;
  rights_deadline_policy_ref: string;
  retention_policy_ref: string;
  effective_from: string;
  reason: string;
}

export interface JurisdictionPublication {
  id: string;
  profile_id: string;
  effective_from: string;
  decision_ref: string;
}

interface Keyset<T> {
  data: T[];
  meta: { nextCursor: string | null };
}

const PATH = '/platform/jurisdiction-profiles';

async function list<T>(path: string, tenantId: string, after?: string) {
  const { data } = await backendApi.get<Keyset<T>>(path, {
    params: { tenant_id: tenantId, limit: 25, ...(after ? { after } : {}) },
  });
  return { rows: data.data, next: data.meta.nextCursor };
}

export const fetchJurisdictionDrafts = (tenantId: string, after?: string) =>
  list<JurisdictionDraft>(`${PATH}/drafts`, tenantId, after);
export const fetchJurisdictionPublications = (tenantId: string, after?: string) =>
  list<JurisdictionPublication>(PATH, tenantId, after);

async function post(path: string, body: { intent_id: string }) {
  await backendApi.post(path, body, { headers: { 'Idempotency-Key': body.intent_id } });
}

export const draftJurisdictionProfile = (body: {
  intent_id: string;
  tenant_id: string;
  country_code: string;
  matrix_version: string;
  rights_deadline_policy_ref: string;
  retention_policy_ref: string;
  effective_from: string;
  reason: string;
  supersedes_profile_id?: string;
}) => post(`${PATH}/drafts`, body);

export const publishJurisdictionProfile = (
  id: string,
  body: { intent_id: string; tenant_id: string; decision_ref: string },
) => post(`${PATH}/drafts/${encodeURIComponent(id)}/publish`, body);
