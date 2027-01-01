import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchOwnRecordPage } from '@/lib/api/own-records';

/** One server list, 100 rows a page at most, next page on request. Online only. */
export function useOwnRecordPages<T>(path: string) {
  const query = useInfiniteQuery({
    queryKey: ['own-records', path],
    queryFn: ({ pageParam }) => fetchOwnRecordPage<T>(path, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    // A link that ended must not keep showing from cache.
    gcTime: 0,
    retry: false,
  });
  return { query, items: query.data?.pages.flatMap((page) => page.items) ?? [] };
}
