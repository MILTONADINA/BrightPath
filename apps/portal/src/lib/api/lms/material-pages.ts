import { backendApi } from '../backendApi';
import { RowCeilingExceededError } from '../bounded-rows';

/**
 * The material list endpoints return a bare array capped at 100 rows a page
 * (backend MaterialPageQueryDto), so a caller that sends no `page` silently
 * gets the first 100 rows and cannot tell the list was cut off. This walks
 * `page` until a short page, and fails loudly past the ceiling instead of
 * presenting a truncated list as complete (INV-TRUTH-004 / INV-TRUTH-006).
 */
export const MATERIAL_PAGE_SIZE = 100;
export const MATERIAL_MAX_PAGES = 50;

export async function fetchAllMaterialPages<T>(
  path: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; page <= MATERIAL_MAX_PAGES; page += 1) {
    const { data } = await backendApi.get<T[]>(path, {
      params: { ...params, page, limit: MATERIAL_PAGE_SIZE },
    });
    rows.push(...data);
    if (data.length < MATERIAL_PAGE_SIZE) return rows;
  }
  throw new RowCeilingExceededError(
    'Course materials',
    MATERIAL_MAX_PAGES * MATERIAL_PAGE_SIZE,
  );
}
