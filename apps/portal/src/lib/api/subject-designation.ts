/**
 * Core-subject designation calls (feature 02 STRUCT-SUBJ-001..004), over the
 * published /subject-catalogue operations. Tenant and actor come from the
 * session; the school id comes from the caller's own profile.
 */
import { backendApi } from '@/lib/api/backend-api-client';

export interface SubjectDesignationDraft {
  id: string;
  organization_id: string;
  subject_code: string;
  is_core: boolean;
  base_version: number;
  reason: string;
  drafted_by: string;
  created_at: string;
  published_version: number | null;
}
export interface SubjectDesignationPage {
  data: SubjectDesignationDraft[];
  meta: { total: number; hasMore: boolean; nextCursor: string | null };
}

export async function fetchSubjectDesignations(
  school: string,
  cursor?: string
): Promise<SubjectDesignationPage> {
  const { data } = await backendApi.get<SubjectDesignationPage>('/subject-catalogue/drafts', {
    params: { organization_id: school, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export async function draftSubjectDesignation(
  body: {
    organization_id: string;
    subject_code: string;
    is_core: boolean;
    base_version: number;
    reason: string;
  },
  intentId: string
): Promise<void> {
  await backendApi.post('/subject-catalogue/drafts', body, {
    headers: { 'Idempotency-Key': intentId },
  });
}

export async function publishSubjectDesignation(
  draftId: string,
  school: string,
  intentId: string
): Promise<void> {
  await backendApi.post(
    `/subject-catalogue/drafts/${encodeURIComponent(draftId)}/publish`,
    { organization_id: school },
    { headers: { 'Idempotency-Key': intentId } }
  );
}
