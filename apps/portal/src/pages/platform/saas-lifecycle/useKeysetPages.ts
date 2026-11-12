import { useCallback, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { MAX_PAGE_SIZE, type LifecyclePage, type PageRequest } from '@/lib/api/saas-lifecycle';

type Cursor = number | string | null;

/**
 * Keyset paging over a feature 93 list. Each page is at most 100 rows
 * (MAX_PAGE_SIZE); the cursor stack lets the operator step back without
 * re-reading from the start.
 */
export function useKeysetPages<T>(
  key: readonly unknown[],
  fetchPage: (page: PageRequest) => Promise<LifecyclePage<T>>,
  pageSize: number = MAX_PAGE_SIZE,
) {
  const [cursors, setCursors] = useState<Cursor[]>([null]);
  const after = cursors[cursors.length - 1];
  const limit = Math.min(pageSize, MAX_PAGE_SIZE);

  const query = useQuery({
    queryKey: [...key, limit, after],
    queryFn: () => fetchPage({ limit, after }),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const nextCursor = query.data?.next_cursor ?? null;

  const next = useCallback(() => {
    if (nextCursor !== null) setCursors((stack) => [...stack, nextCursor]);
  }, [nextCursor]);

  const previous = useCallback(() => {
    setCursors((stack) => (stack.length > 1 ? stack.slice(0, -1) : stack));
  }, []);

  return {
    query,
    pageNumber: cursors.length,
    hasNext: nextCursor !== null,
    hasPrevious: cursors.length > 1,
    next,
    previous,
  };
}
