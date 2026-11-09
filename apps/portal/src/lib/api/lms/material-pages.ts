import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

/** Largest page the backend serves for the materials reads (max 100). */
export const MATERIAL_PAGE_SIZE = 100;

/**
 * Exhaust a keyset-paged materials endpoint (GET /lms/materials/detailed or
 * GET /academic/materials). Follows meta.nextCursor until meta.hasMore is false,
 * so a class with more than one page is never shown short. Past the
 * materialization ceiling it THROWS (RowMaterializationLimitError) rather than
 * returning a partial list as if it were complete (INV-TRUTH-004).
 */
export function fetchAllMaterialRows<T>(
  path: '/lms/materials/detailed' | '/academic/materials',
  params: { classId?: string },
  resource: string
): Promise<T[]> {
  return fetchAllRows<T>(
    (after) =>
      backendApi.get<{ data: T[] }>(path, {
        params: { ...params, limit: MATERIAL_PAGE_SIZE, ...(after ? { after } : {}) },
      }),
    { resource }
  );
}
