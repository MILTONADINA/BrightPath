import { backendApi } from '@/lib/api/backendApi';
import { fetchAllRows } from '@/lib/api/pagination';

const ROOT = '/university/programmes';

export interface Department {
  id: string;
  name: string;
  code: string;
}

export interface Programme {
  id: string;
  department_id: string;
  code: string;
  name: string;
  version_no: number | null;
}

export interface ProgrammeDraft {
  id: string;
  programme_id: string;
  department_id: string;
  code: string;
  name: string;
  program_type: string;
  duration_years: string | number;
  total_credits: number;
  is_offered: boolean;
  effective_from: string;
  base_version: number;
  reason: string;
  drafted_by: string;
  created_at: string;
  published_version_no: number | null;
}

/** Every row of one school list, 100 at a time. */
function every<T>(path: string, organizationId: string) {
  return fetchAllRows<T>(async (cursor) => {
    const { data } = await backendApi.get<{ items: T[]; next_cursor: string | null }>(path, {
      params: {
        organization_id: organizationId,
        limit: 100,
        ...(cursor ? { cursor } : {}),
      },
    });
    return {
      data: data.items,
      meta: { hasMore: !!data.next_cursor, nextCursor: data.next_cursor },
    };
  });
}

export const loadDepartments = (school: string) =>
  every<Department>(`${ROOT}/draft-choices/departments`, school);
export const loadChoices = (school: string) =>
  every<Programme>(`${ROOT}/draft-choices/programmes`, school);
export const loadDrafts = (school: string) => every<ProgrammeDraft>(`${ROOT}/drafts`, school);

const withKey = (intentId: string) => ({ headers: { 'Idempotency-Key': intentId } });

export const sendDraft = (body: object, intentId: string) =>
  backendApi.post(`${ROOT}/drafts`, body, withKey(intentId));
export const sendPublication = (draftId: string, school: string, intentId: string) =>
  backendApi.post(
    `${ROOT}/drafts/${draftId}/publish`,
    { organization_id: school },
    withKey(intentId)
  );
