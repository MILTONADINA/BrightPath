/** The learner and published-class choices, from the published list operations only. */
import { backendApi } from '@/lib/api/backendApi';
import { ENROLMENT_PATHS } from './operations';

export interface Choice {
  id: string;
  label: string;
}

export interface Choices {
  items: Choice[];
  more: boolean;
}

interface LearnerRow {
  id: string;
  first_name: string;
  last_name: string;
  admission_number: string;
}

interface ClassPage {
  data: { id: string; name: string; level_code: string; status: string }[];
  meta: { hasMore: boolean; nextCursor?: string | null };
}

const PAGE = 100;
/** Cursor pages followed before the class list reports it was cut short. */
const CLASS_PAGES = 10;

/**
 * One server page of one school's learners; a longer list is narrowed by the
 * search term. The server checks the school against what the caller reads.
 */
export async function searchLearners(organizationId: string, search: string): Promise<Choices> {
  const response = await backendApi.get<LearnerRow[]>(ENROLMENT_PATHS.listLearners, {
    params: { page: 1, limit: PAGE, organization_id: organizationId, ...(search ? { search } : {}) },
  });
  // The transport lifts the envelope's `meta` onto the response.
  const meta = (response as typeof response & { meta?: { hasMore?: boolean } }).meta;
  return {
    items: response.data.map((row) => ({
      id: row.id,
      label: `${row.first_name} ${row.last_name} (${row.admission_number})`,
    })),
    more: meta?.hasMore === true,
  };
}

export async function listPublishedClasses(): Promise<Choices> {
  const items: Choice[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < CLASS_PAGES; page += 1) {
    const params: { limit: number; cursor?: string } = cursor ? { limit: PAGE, cursor } : { limit: PAGE };
    const { data } = await backendApi.get<ClassPage>(ENROLMENT_PATHS.listClasses, { params });
    items.push(
      ...data.data
        .filter((row) => row.status === 'published')
        .map((row) => ({ id: row.id, label: `${row.name} (${row.level_code})` })),
    );
    cursor = data.meta.hasMore ? (data.meta.nextCursor ?? null) : null;
    if (!cursor) return { items, more: false };
  }
  return { items, more: true };
}
