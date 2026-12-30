/** Release profile cells (audit J124, feature 08 PC-1): platform operators. */
import { backendApi } from '@/lib/api/backend-api-client';

export interface ProfileCellInput {
  dimension: string;
  subject: string;
  label: string;
  status: string;
  evidence_ref?: string;
  owner?: string;
}

export interface ProfileCellDraft {
  id: string;
  base_version: number;
  cells: ProfileCellInput[];
  created_at: string;
}

export interface ProfileCell {
  id: string;
  profile_version: number;
  dimension: string;
  subject: string;
  label: string;
  status: string;
  evidence_ref: string | null;
  owner: string | null;
}

interface NamedPage<T> {
  data: T[];
  meta: { next_cursor: string | null };
}

const PATH = '/platform/profile-cells';

async function list<T>(path: string, profileKey: string, after?: string) {
  const { data } = await backendApi.get<NamedPage<T>>(path, {
    params: { profile_key: profileKey, ...(after ? { after } : {}) },
  });
  return { rows: data.data, next: data.meta.next_cursor };
}

export const fetchProfileCellDrafts = (key: string, after?: string) =>
  list<ProfileCellDraft>(`${PATH}/drafts`, key, after);
export const fetchProfileCells = (key: string, after?: string) =>
  list<ProfileCell>(PATH, key, after);

export async function draftProfileCells(body: {
  intent_id: string;
  profile_key: string;
  cells: ProfileCellInput[];
}) {
  await backendApi.post(`${PATH}/drafts`, body);
}

export async function publishProfileCells(draftId: string, intent_id: string) {
  await backendApi.post(`${PATH}/drafts/${encodeURIComponent(draftId)}/publish`, { intent_id });
}
