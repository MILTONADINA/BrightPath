import { backendApi } from '@/lib/api/backend-api-client';

export interface HeadedDepartment {
  id: string;
  name: string;
}

export interface DepartmentMeanRow {
  subject_id: string;
  subject_name: string;
  class_id: string;
  class_name: string;
  learner_count: number;
  mean_score: string | null;
  max_value: string | null;
  mean_status: 'CALCULATED' | 'MIXED_MAXIMUM';
}

interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

const ROOT = '/hod/headed-departments';

export async function fetchHeadedDepartments(): Promise<Page<HeadedDepartment>> {
  const { data } = await backendApi.get<Page<HeadedDepartment>>(ROOT, {
    params: { limit: 100 },
  });
  return data;
}

export async function fetchDepartmentMeans(
  departmentId: string,
  cursor?: string,
): Promise<Page<DepartmentMeanRow>> {
  const { data } = await backendApi.get<Page<DepartmentMeanRow>>(
    `${ROOT}/${encodeURIComponent(departmentId)}/mean-scores`,
    { params: { limit: 50, ...(cursor ? { cursor } : {}) } },
  );
  return data;
}
