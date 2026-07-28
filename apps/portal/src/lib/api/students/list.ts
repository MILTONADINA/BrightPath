import { backendApi } from '../backendApi';
import type { Student } from './core';

export interface StudentsListParams {
  organizationId?: string;
  status?: Student['current_status'];
  search?: string;
  gradeLevel?: string;
  classId?: string;
  limit?: number;
  offset?: number;
}

interface StudentsListMeta {
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

interface StudentPage {
  students: Student[];
  meta?: StudentsListMeta;
}

const MAX_PAGE_SIZE = 100;

async function fetchStudentPage(
  params: StudentsListParams,
  page: number,
  limit: number,
): Promise<StudentPage> {
  const response = await backendApi.get<Student[]>('/students', {
    params: {
      page,
      limit,
      search: params.search,
      status: params.status,
      class_id: params.classId,
    },
  });
  const students = Array.isArray(response.data) ? response.data : [];
  const meta = (
    response as typeof response & { meta?: StudentsListMeta }
  ).meta;
  return { students, meta };
}

/**
 * Fetch students with optional explicit page sizing. Most portal consumers are
 * selectors that require the complete tenant list, so an unpaged call walks
 * the backend's bounded 100-row pages instead of silently exposing page one.
 */
export async function fetchStudents(
  params: StudentsListParams = {},
): Promise<{ students: Student[]; total: number }> {
  const limit = params.limit ?? MAX_PAGE_SIZE;
  let page =
    params.offset === undefined
      ? 1
      : Math.floor(params.offset / limit) + 1;
  const first = await fetchStudentPage(params, page, limit);

  if (params.limit !== undefined || params.offset !== undefined) {
    return {
      students: first.students,
      total: first.meta?.total ?? first.students.length,
    };
  }

  const students = [...first.students];
  let meta = first.meta;
  while (meta?.hasMore) {
    page += 1;
    const next = await fetchStudentPage(params, page, limit);
    // A false hasMore value is the server's authoritative termination signal;
    // an empty page additionally prevents a stale meta value looping forever.
    if (next.students.length === 0) break;
    students.push(...next.students);
    meta = next.meta;
  }

  return {
    students,
    total: meta?.total ?? first.meta?.total ?? students.length,
  };
}
