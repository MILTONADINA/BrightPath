import { API_OPERATIONS } from '@brightpath/shared/api';
import { useCallback } from 'react';
import { backendApi } from '@/lib/backend-api';
import type { LocalePolicyPage } from '@/lib/api/locale-policy';
import { useContentIntent } from '@/pages/settings/locale-policy/useContentIntent';

export interface Tenant { id: string; name: string }
export interface ProfileDraft {
  id: string;
  country_code: string;
  matrix_version: string;
  rights_deadline_policy_ref: string;
  retention_policy_ref: string;
  effective_from: string;
  reason: string;
  supplied_by: string | null;
  drafted_by: string;
  is_newest?: boolean;
}
export interface ProfilePublication {
  id: string;
  profile_id: string;
  effective_from: string;
  decision_ref: string;
}
export interface ProfileContent {
  tenant_id: string;
  country_code: string;
  matrix_version: string;
  rights_deadline_policy_ref: string;
  retention_policy_ref: string;
  effective_from: string;
  reason: string;
  supplied_by: string;
  supersedes_profile_id?: string;
}
export type ProfileAction =
  | { draft: ProfileContent }
  | { publish: string; tenantId: string; decision: string };

type Envelope<T> = T | { success: true; data: T };
async function page<T>(path: string, params: Record<string, unknown>) {
  const { data } = await backendApi.get<Envelope<LocalePolicyPage<T>>>(path.replace('/api/v1', ''), { params });
  const result = 'success' in data ? data.data : data;
  if (!Array.isArray(result.data) || !result.meta) throw new Error('Incomplete page');
  return result;
}

export const tenants = (after?: string) =>
  page<Tenant>(API_OPERATIONS.LocalePolicyJurisdictionLifecycleController_tenants.path, { after, limit: 100 });
export const profileDrafts = (tenantId: string, after?: string) =>
  page<ProfileDraft>(API_OPERATIONS.LocalePolicyJurisdictionLifecycleController_drafts.path,
    { tenant_id: tenantId, after, limit: 25 });
export const profilePublications = (tenantId: string, after?: string) =>
  page<ProfilePublication>(API_OPERATIONS.LocalePolicyJurisdictionLifecycleController_published.path,
    { tenant_id: tenantId, after, limit: 25 });

/** One intent id for one content while the form lives; the id is minted where it is sent. */
export function useSendProfile() {
  const intentFor = useContentIntent();
  return useCallback(async (action: ProfileAction) => {
    const intent = intentFor(action);
    const path = 'draft' in action
      ? API_OPERATIONS.LocalePolicyJurisdictionLifecycleController_draft.path
      : API_OPERATIONS.LocalePolicyJurisdictionLifecycleController_publish.path
        .replace('{id}', encodeURIComponent(action.publish));
    const fields = 'draft' in action ? action.draft : { tenant_id: action.tenantId, decision_ref: action.decision };
    await backendApi.post(path.replace('/api/v1', ''), { ...fields, intent_id: intent }, {
      headers: { 'Idempotency-Key': intent }, ownOutcomeNotice: true,
    });
  }, [intentFor]);
}
