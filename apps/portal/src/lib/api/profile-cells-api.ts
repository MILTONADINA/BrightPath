/** Release profile cells (audit J124, feature 08 FR-010): platform operators. */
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
  reason: string;
  cells: ProfileCellInput[];
  created_at: string;
}

export interface ProfileCellPublication {
  id: string;
  profile_version: number;
  effective_from: string;
  approved_by: string;
}

const PATH = '/profile/cells';

/** An answer without a list is a failed read, never an empty one (INV-TRUTH-001). */
async function list<T>(path: string, profileKey: string, cursor?: string) {
  const { data } = await backendApi.get<{ items: T[]; next_cursor: string | null }>(path, {
    params: { profile_key: profileKey, ...(cursor ? { cursor } : {}) },
  });
  if (!Array.isArray(data?.items)) throw new Error('profile cells: no list in the answer');
  return { rows: data.items, next: data.next_cursor };
}

export const fetchProfileCellDrafts = (key: string, cursor?: string) =>
  list<ProfileCellDraft>(`${PATH}/drafts`, key, cursor);
export const fetchProfileCellPublications = (key: string, cursor?: string) =>
  list<ProfileCellPublication>(`${PATH}/publications`, key, cursor);

export async function draftProfileCells(body: {
  intent_id: string;
  profile_key: string;
  reason: string;
  cells: ProfileCellInput[];
}) {
  await backendApi.post(`${PATH}/drafts`, body);
}

export async function publishProfileCells(draftId: string, intent_id: string) {
  await backendApi.post(`${PATH}/drafts/${encodeURIComponent(draftId)}/publication`, {
    intent_id,
  });
}
