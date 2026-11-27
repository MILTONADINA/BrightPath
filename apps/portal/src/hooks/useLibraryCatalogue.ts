import { useInfiniteQuery } from '@tanstack/react-query';
import {
  fetchCataloguePage,
  type CataloguePage,
} from '@/lib/api/library/catalogue';

/** Cursor-paged catalogue (FR-002 page cap lives on the server). */
export function useLibraryCatalogue() {
  return useInfiniteQuery<CataloguePage, Error>({
    queryKey: ['library-catalogue'],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchCataloguePage(typeof pageParam === 'string' ? pageParam : null),
    getNextPageParam: (last) => last.nextCursor,
    retry: false,
  });
}
