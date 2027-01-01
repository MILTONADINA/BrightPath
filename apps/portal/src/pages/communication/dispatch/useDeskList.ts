/** One server-paged list of the send screen, school in the key. */
import { useInfiniteQuery } from '@tanstack/react-query';
import type { DeskPage } from '@/lib/api/comm-dispatch-desk';

export function useDeskList<T>(key: string[], load: (cursor: string | null) => Promise<DeskPage<T>>) {
  const query = useInfiniteQuery({
    queryKey: ['comm-dispatch-desk', ...key],
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  return { query, items: query.data?.pages.flatMap((p) => p.items) ?? [] };
}
