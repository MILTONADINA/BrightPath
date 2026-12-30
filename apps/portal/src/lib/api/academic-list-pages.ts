import { backendApi } from './backendApi';
import type { BoundedPage } from './bounded-page';

/**
 * Keyset list reader for the academic list endpoints that return
 * `{ data, meta: { total, limit, hasMore, nextCursor } }` (ledger academic-12..15):
 *   GET /academic/years, /academic/programs, /academic/subjects/option-groups,
 *   /academic/subjects/enrollments/student/:studentId
 * The backend query keys are `limit` and `after` (AcademicListPageQueryDto).
 */
export const ACADEMIC_LIST_PAGE_LIMIT = 100;
export const ACADEMIC_LIST_MAX_PAGES = 20;

export class AcademicListPageCapError extends Error {
  constructor(
    readonly path: string,
    readonly maxPages: number
  ) {
    super(`${path} has more than ${maxPages} pages; refusing to return a truncated list`);
    this.name = 'AcademicListPageCapError';
  }
}

export class AcademicListShapeError extends Error {
  constructor(
    readonly path: string,
    reason: string
  ) {
    super(`${path} returned a malformed list page: ${reason}`);
    this.name = 'AcademicListShapeError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePage<T>(path: string, body: unknown): BoundedPage<T> {
  if (!isRecord(body)) throw new AcademicListShapeError(path, 'body is not an object');
  const { data, meta } = body;
  if (!Array.isArray(data)) throw new AcademicListShapeError(path, 'data is not an array');
  if (!isRecord(meta)) throw new AcademicListShapeError(path, 'meta is missing');
  const { total, limit, hasMore, nextCursor } = meta;
  if (typeof hasMore !== 'boolean') {
    throw new AcademicListShapeError(path, 'meta.hasMore is not a boolean');
  }
  if (nextCursor !== null && typeof nextCursor !== 'string') {
    throw new AcademicListShapeError(path, 'meta.nextCursor is not a string or null');
  }
  if (hasMore && nextCursor === null) {
    throw new AcademicListShapeError(path, 'meta.hasMore is true without a nextCursor');
  }
  if (typeof total !== 'number' || typeof limit !== 'number') {
    throw new AcademicListShapeError(path, 'meta.total/limit are not numbers');
  }
  // Elements are validated by the endpoint contract (OpenAPI); only the envelope is checked here.
  const rows: T[] = data;
  return { data: rows, meta: { total, limit, hasMore, nextCursor } };
}

export async function fetchAcademicListPages<T>(
  path: string,
  params: Record<string, string> = {}
): Promise<T[]> {
  const rows: T[] = [];
  let after: string | undefined;
  for (let page = 0; page < ACADEMIC_LIST_MAX_PAGES; page += 1) {
    const response = await backendApi.get<unknown>(path, {
      params: { ...params, limit: ACADEMIC_LIST_PAGE_LIMIT, ...(after ? { after } : {}) },
    });
    const parsed = parsePage<T>(path, response.data);
    rows.push(...parsed.data);
    if (!parsed.meta.hasMore) return rows;
    after = parsed.meta.nextCursor ?? undefined;
  }
  throw new AcademicListPageCapError(path, ACADEMIC_LIST_MAX_PAGES);
}

export function fetchAcademicYearRows<T>(): Promise<T[]> {
  return fetchAcademicListPages<T>('/academic/years');
}

export function fetchAcademicProgramRows<T>(organizationId?: string): Promise<T[]> {
  return fetchAcademicListPages<T>(
    '/academic/programs',
    organizationId ? { organizationId } : {}
  );
}

export function fetchSubjectOptionGroupRows<T>(): Promise<T[]> {
  return fetchAcademicListPages<T>('/academic/subjects/option-groups');
}

export function fetchStudentSubjectEnrollmentRows<T>(studentId: string): Promise<T[]> {
  return fetchAcademicListPages<T>(
    `/academic/subjects/enrollments/student/${encodeURIComponent(studentId)}`
  );
}
