import { backendApi } from '../backendApi';

export type Resource = 'faculties' | 'departments';
export type Picker = Resource | 'schools';
export interface Unit {
  id: string;
  name: string;
  code?: string;
  organization_id?: string;
  faculty_id?: string;
}
interface Page {
  items: Unit[];
  pageInfo: { hasMore: boolean; nextCursor: string | null };
}

export async function structurePage(kind: Picker, cursor: string | null) {
  const path = kind === 'schools' ? 'faculties' : kind;
  const { data } = await backendApi.get<Page>(`/university/structure/${path}`, {
    params: { limit: 100, ...(cursor && { cursor }), ...(kind === 'schools' && { kind }) },
  });
  if (!Array.isArray(data?.items) || typeof data.pageInfo?.hasMore !== 'boolean'
    || (data.pageInfo.hasMore && (!data.pageInfo.nextCursor || data.pageInfo.nextCursor === cursor))) {
    throw new Error('Invalid structure page');
  }
  return data;
}

export type Change =
  | { action: 'create'; resource: Resource; parent: string; name: string; code: string }
  | { action: 'rename'; resource: Resource; id: string; name: string }
  | { action: 'end'; resource: 'departments'; id: string };

/** One instance per mounted form. An uncertain response keeps its request key. */
export function structureWriter() {
  let pending: { payload: string; intent: string } | undefined;
  return async (change: Change) => {
    const payload = JSON.stringify(change);
    if (pending?.payload !== payload) pending = { payload, intent: crypto.randomUUID() };
    await changeStructure(change, pending.intent);
    pending = undefined;
  };
}

async function changeStructure(change: Change, intent: string) {
  const base = `/university/${change.resource}`;
  const config = { headers: { 'Idempotency-Key': intent } };
  const faculty = change.resource === 'faculties';
  if (change.action === 'create') {
    await backendApi.post(base, faculty
      ? { organization_id: change.parent, faculty_name: change.name, faculty_code: change.code }
      : { faculty_id: change.parent, name: change.name, code: change.code }, config);
    return;
  }
  const path = `${base}/${encodeURIComponent(change.id)}`;
  if (change.action === 'end') await backendApi.delete(path, config);
  else await backendApi.patch(path, faculty ? { faculty_name: change.name } : { name: change.name }, config);
}
