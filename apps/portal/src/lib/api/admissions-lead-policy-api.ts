/** Lead policy lifecycle (audit J121, feature 04). */
import { backendApi } from '@/lib/api/backend-api-client';

export interface LeadPolicyValues {
  purpose: string;
  allowed_channels: string[];
  notice_version: string;
  lawful_basis_ref: string;
  retention_days: number;
  max_pending_leads: number;
}

export interface LeadPolicyDraft extends LeadPolicyValues {
  id: string;
  base_version: number;
  created_at: string;
}

export interface LeadPolicy extends LeadPolicyValues {
  id: string;
  version: number;
  created_at: string;
  ended?: boolean;
}

interface NamedPage<T> {
  data: T[];
  meta: { next_cursor: string | null };
}

const PATH = '/admissions/lead-policies';
const params = (school: string, after?: string) => ({
  organization_id: school,
  limit: 25,
  ...(after ? { after } : {}),
});

export async function fetchLeadPolicyDrafts(school: string, after?: string) {
  const { data } = await backendApi.get<NamedPage<LeadPolicyDraft>>(`${PATH}/drafts`, {
    params: params(school, after),
  });
  return { rows: data.data, next: data.meta.next_cursor };
}

export async function fetchLeadPolicies(school: string, after?: string) {
  const { data } = await backendApi.get<NamedPage<LeadPolicy>>(PATH, {
    params: params(school, after),
  });
  return { rows: data.data, next: data.meta.next_cursor };
}

export async function draftLeadPolicy(
  body: LeadPolicyValues & { organization_id: string; intent_id: string },
) {
  await backendApi.post(`${PATH}/drafts`, body);
}

export async function publishLeadPolicy(school: string, draftId: string, intent_id: string) {
  await backendApi.post(
    `${PATH}/drafts/${encodeURIComponent(draftId)}/publish`,
    { intent_id },
    { params: { organization_id: school } },
  );
}

export async function endLeadPolicy(school: string, id: string, intent_id: string, reason: string) {
  await backendApi.post(
    `${PATH}/${encodeURIComponent(id)}/end`,
    { intent_id, reason },
    { params: { organization_id: school } },
  );
}
