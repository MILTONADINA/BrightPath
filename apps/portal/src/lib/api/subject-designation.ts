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
  subjectsOverflow: boolean;
  subjects: {code: string; name: string}[];
  data: SubjectDesignationDraft[];
  meta: { total: number; hasMore: boolean; nextCursor: string | null };
}

async function page(school: string, cursor?: string): Promise<SubjectDesignationPage> {
  const { data } = await backendApi.get<SubjectDesignationPage>('/subject-catalogue/drafts', {
    params: { organization_id: school, ...(cursor ? { cursor } : {}) },
  });
  return data;
}

export async function draftSubjectDesignation(
  body: { organization_id: string; subject_code: string; is_core: boolean; base_version: number; reason: string },
  intentId: string,
): Promise<void> {
  await backendApi.post('/subject-catalogue/drafts', body, { headers: { 'Idempotency-Key': intentId } });
}

export async function publishSubjectDesignation(draftId: string, school: string, intentId: string): Promise<void> {
  await backendApi.post(
    `/subject-catalogue/drafts/${encodeURIComponent(draftId)}/publish`,
    { organization_id: school },
    { headers: { 'Idempotency-Key': intentId } },
  );
}
// Do not offer a base version until every page has been considered.
export async function fetchSubjectDesignations(school: string): Promise<SubjectDesignationPage> {
  const result = await page(school);
  const seen = new Set<string>();
  while (result.meta.hasMore) {
    const cursor = result.meta.nextCursor;
    if (!cursor || seen.has(cursor) || result.data.length >= 10000) throw new Error('Incomplete designation list');
    seen.add(cursor);
    const next = await page(school, cursor);
    result.data.push(...next.data);
    result.meta = next.meta;
  }
  return result;
}
