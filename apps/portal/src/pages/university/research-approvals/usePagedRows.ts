import { useInfiniteQuery } from '@tanstack/react-query';
import type { KeysetPage } from '@/lib/api/university/research-approvals';

/** `queryKey` names the school, so one school's page is never shown for another. */
export function usePagedRows<T>(
  queryKey: unknown[],
  fetchPage: (cursor: string | null) => Promise<KeysetPage<T>>
) {
  return useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
  });
}
