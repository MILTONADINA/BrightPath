import { backendApi } from '../backendApi';
import type { ParentProfile } from './assessments-and-grades';

export const PARENT_PAGE_SIZE = 100;
/** At most 100 pages (10,000 guardians); an unfinished traversal is never data. */
export const PARENT_MAX_PAGES = 100;
export const PARENTS_INCOMPLETE_MESSAGE =
  'Parent list is incomplete. Sending is unavailable until the complete list can be loaded. Please retry.';

export class IncompleteParentsError extends Error {
  constructor(readonly reason: 'page-failed' | 'page-bound' | 'cursor-stalled') {
    super(PARENTS_INCOMPLETE_MESSAGE);
    this.name = 'IncompleteParentsError';
  }
}

export async function fetchAllParents(_schoolId: string): Promise<ParentProfile[]> {
  const parents: ParentProfile[] = [];
  let after: string | undefined;
  for (let page = 0; page < PARENT_MAX_PAGES; page += 1) {
    let rows: ParentProfile[];
    try {
      const { data } = await backendApi.get<ParentProfile[]>('/teacher/parents', {
        params: { limit: PARENT_PAGE_SIZE, ...(after ? { after } : {}) },
      });
      if (!Array.isArray(data)) throw new IncompleteParentsError('page-failed');
      rows = data;
    } catch {
      throw new IncompleteParentsError('page-failed');
    }
    parents.push(...rows);
    // The endpoint's cursor is the last guardian id; a short page is terminal
    // (TeacherParentsPageQueryDto), not a nextCursor envelope.
    if (rows.length < PARENT_PAGE_SIZE) return parents;
    const next = rows[rows.length - 1]?.id;
    if (!next || (after && next <= after)) {
      throw new IncompleteParentsError('cursor-stalled');
    }
    after = next;
  }
  throw new IncompleteParentsError('page-bound');
}
