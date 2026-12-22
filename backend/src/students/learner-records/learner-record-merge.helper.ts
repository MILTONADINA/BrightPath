import { toIdCursorPage } from '../../common/id-cursor-page.helper';
import type { StudentRecordPageQueryDto } from '../dto/student-record-page-query.dto';
import { studentRecordPageArgs } from '../students-record-page.helper';

export interface DatedRow {
  id: string;
  date: Date;
}

/** Newest first, then id descending: the order the legacy lists already use. */
const newestFirst = (a: DatedRow, b: DatedRow) =>
  b.date.getTime() - a.date.getTime() || b.id.localeCompare(a.id);

/**
 * One id-cursor page over two sources: the records in force (held in memory)
 * and the legacy rows (read by `legacyAfter`, already in the same order).
 */
export async function mergedRecordPage<T extends DatedRow>(
  governed: T[],
  legacy: {
    count(): Promise<number>;
    dateOf(id: string): Promise<Date | null>;
    after(cursor: DatedRow | null, take: number): Promise<T[]>;
  },
  page: StudentRecordPageQueryDto = {},
) {
  const { limit, take } = studentRecordPageArgs(page);
  const total = (await legacy.count()) + governed.length;
  let cursor: DatedRow | null = null;
  if (page.cursor) {
    const date =
      governed.find((row) => row.id === page.cursor)?.date ??
      (await legacy.dateOf(page.cursor));
    if (!date) return toIdCursorPage<T>([], limit, total);
    cursor = { id: page.cursor, date };
  }
  const held = cursor;
  const rest = held
    ? governed.filter((row) => newestFirst(held, row) < 0)
    : governed;
  const rows = [...rest, ...(await legacy.after(cursor, take))]
    .sort(newestFirst)
    .slice(0, take);
  return toIdCursorPage(rows, limit, total);
}
