/** The school's cohort-to-section links, shared by the link panel and the class line. */
import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchSectionLinks } from '@/lib/api/cohort-section-links';

export function useSectionLinks(school: string | null, online: boolean) {
  return useInfiniteQuery({
    queryKey: ['cohort-section-links', school],
    enabled: online && !!school,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchSectionLinks(school as string, pageParam),
    getNextPageParam: (last) => (last.meta.hasMore ? (last.meta.nextCursor ?? undefined) : undefined),
    retry: false,
  });
}
