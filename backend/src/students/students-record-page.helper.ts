import type { StudentRecordPageQueryDto } from './dto/student-record-page-query.dto';

export const STUDENT_RECORD_PAGE_DEFAULT_LIMIT = 100;

/**
 * Prisma args for one id-cursor page. Reads `limit + 1` rows so `hasMore` is
 * exact; `toIdCursorPage` trims the extra row. The cursor is the last id the
 * caller already holds, so `skip: 1` resumes after it.
 */
export function studentRecordPageArgs(page: StudentRecordPageQueryDto = {}) {
  const limit = page.limit ?? STUDENT_RECORD_PAGE_DEFAULT_LIMIT;
  const take = limit + 1;
  const cursorArgs: { cursor?: { id: string }; skip?: number } = page.cursor
    ? { cursor: { id: page.cursor }, skip: 1 }
    : {};
  return { limit, take, cursorArgs };
}
