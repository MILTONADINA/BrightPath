/**
 * Feature 40 FR-015 / FR-017: the attendance register is shown in bounded
 * pages of at most UX_MAX_LIST_ROWS learners (NFR Scale), never silently
 * cut. Row identity is the learner id plus its 1-based register position,
 * stable across pages. Pure helpers.
 */
import { UX_MAX_LIST_ROWS } from '@/lib/ux/ux-layout';

/** Above this many learners the register is paged instead of rendered at once. */
export const REGISTER_PAGE_SIZE = UX_MAX_LIST_ROWS;

export interface RegisterPage<T> {
  rows: T[];
  /** 0-based page index after clamping. */
  page: number;
  pageCount: number;
  /** 1-based register position of the first row on this page. */
  firstRowIndex: number;
  total: number;
}

export function registerPage<T>(rows: ReadonlyArray<T>, requestedPage: number, size = REGISTER_PAGE_SIZE): RegisterPage<T> {
  const pageSize = Math.max(1, Math.min(size, UX_MAX_LIST_ROWS));
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(0, Math.trunc(requestedPage) || 0), pageCount - 1);
  const start = page * pageSize;
  return { rows: rows.slice(start, start + pageSize), page, pageCount, firstRowIndex: start + 1, total };
}

/** The page holding a given learner, so focus can follow the row after a re-sort or roster refresh. */
export function pageOfRow<T>(rows: ReadonlyArray<T>, matches: (row: T) => boolean, size = REGISTER_PAGE_SIZE): number {
  const i = rows.findIndex(matches);
  const pageSize = Math.max(1, Math.min(size, UX_MAX_LIST_ROWS));
  return i < 0 ? 0 : Math.floor(i / pageSize);
}
