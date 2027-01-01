/** Every page of one of the school's lists, 50 rows a request, for a picker. */
import { useEffect } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import type { Page } from './authorityDraftsApi';

export function usePagedList<T>(
  key: readonly unknown[],
  fetchPage: (cursor: string | null) => Promise<Page<T>>,
  enabled = true
) {
  const query = useInfiniteQuery({
    queryKey: ['authority-rules', 'all', ...key],
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    enabled,
  });
  const { hasNextPage, isFetching, isError, fetchNextPage } = query;
  useEffect(() => {
    if (hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [hasNextPage, isFetching, isError, fetchNextPage]);
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    isError,
    error: query.error,
    retry: () => void query.refetch(),
  };
}
