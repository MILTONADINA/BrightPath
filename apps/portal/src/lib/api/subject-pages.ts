import { backendApi } from './backendApi';

export interface SubjectCategoryCount {
  category: string;
  count: number;
}

export interface SubjectPageEnvelope<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
  categoryCounts: SubjectCategoryCount[];
}

export interface SubjectPageParams {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  isActive?: boolean;
}

const MAX_SUBJECT_ROWS = 10_000;

export async function fetchSubjectPageRows<T>(
  params: SubjectPageParams = {},
): Promise<SubjectPageEnvelope<T>> {
  const response = await backendApi.get<SubjectPageEnvelope<T>>('/academic/subjects', {
    params: {
      page: params.page ?? 1,
      limit: params.limit ?? 50,
      ...(params.search ? { search: params.search } : {}),
      ...(params.category ? { category: params.category } : {}),
      ...(params.isActive === undefined ? {} : { isActive: String(params.isActive) }),
    },
  });
  if (!response.data?.meta || !Array.isArray(response.data.data)) {
    throw new Error('Subject page contract is unavailable');
  }
  return response.data;
}

export async function fetchAllSubjectRows<T>(
  params: Omit<SubjectPageParams, 'page' | 'limit'> = {},
): Promise<T[]> {
  const rows: T[] = [];
  let page = 1;
  while (rows.length < MAX_SUBJECT_ROWS) {
    const envelope = await fetchSubjectPageRows<T>({ ...params, page, limit: 100 });
    rows.push(...envelope.data);
    if (!envelope.meta.hasMore) {
      if (rows.length !== envelope.meta.total) {
        throw new Error('Subject catalog is incomplete');
      }
      return rows;
    }
    page += 1;
  }
  throw new Error('Subject catalog exceeds the safe materialisation limit');
}
