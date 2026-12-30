/**
 * Client-side paging over a bounded backend read (the routes cap their result
 * size). Shows 25 rows per page and never renders the whole bound at once.
 */
import { useEffect, useMemo, useState } from 'react';
import TablePagination from '@mui/material/TablePagination';

export const PAGE_SIZE = 25;

export function usePagedRows<T>(rows: T[] | undefined) {
  const [page, setPage] = useState(0);
  // One stable empty list while the read is pending, so `visible` is not
  // recomputed (and handed out as a new array) on every render.
  const all = useMemo(() => rows ?? [], [rows]);
  const pageCount = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  useEffect(() => {
    if (page > pageCount - 1) setPage(0);
  }, [page, pageCount]);
  const visible = useMemo(
    () => all.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE),
    [all, page],
  );
  const pager = (
    <TablePagination
      component="div"
      count={all.length}
      page={Math.min(page, pageCount - 1)}
      rowsPerPage={PAGE_SIZE}
      rowsPerPageOptions={[PAGE_SIZE]}
      onPageChange={(_, next) => setPage(next)}
    />
  );
  return { visible, pager, page };
}
