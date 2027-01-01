/** Feature 17 linkage review reads: both lists, a page at a time to the end. */
import { useInfiniteQuery, type UseInfiniteQueryResult, type InfiniteData } from '@tanstack/react-query';
import {
  listEmploymentLinkages,
  listPossibleDuplicates,
  type HrReviewPage,
} from '@/lib/api/hr-employments';
import { classifyEmploymentError } from './employmentErrors';
import type { ReviewSource } from './LinkageReview';

/** Map a linkage-review query onto the screen states (online-only, never persisted). */
function toSource<T>(
  q: UseInfiniteQueryResult<InfiniteData<HrReviewPage<T>>>,
  online: boolean,
): ReviewSource<T> {
  if (q.data) {
    const pages = q.data.pages;
    return {
      status: 'ready',
      data: pages.flatMap((page) => page.data),
      truncated: pages.some((page) => page.meta.truncated),
      onMore: q.hasNextPage ? () => void q.fetchNextPage() : undefined,
      loadingMore: q.isFetchingNextPage,
      moreError: q.isFetchNextPageError ? classifyEmploymentError(q.error) : undefined,
    };
  }
  if (q.isError) return { status: 'error', error: classifyEmploymentError(q.error), onRetry: () => void q.refetch() };
  if (!online || q.fetchStatus === 'paused') return { status: 'offline' };
  return { status: 'loading' };
}

export function useLinkageReviewLists(organizationId: string, enabled: boolean, online: boolean) {
  const options = {
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page: HrReviewPage<unknown>) => page.meta.nextCursor ?? undefined,
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    enabled,
  } as const;
  const signals = useInfiniteQuery({
    queryKey: ['hr-linkage-review', organizationId, 'signals'],
    queryFn: ({ pageParam }) => listPossibleDuplicates({ organizationId, cursor: pageParam }),
    ...options,
  });
  const linkages = useInfiniteQuery({
    queryKey: ['hr-linkage-review', organizationId, 'linkages'],
    queryFn: ({ pageParam }) => listEmploymentLinkages({ organizationId, state: 'verified', cursor: pageParam }),
    ...options,
  });
  return {
    signals: toSource(signals, online),
    linkages: toSource(linkages, online),
    reloadLinkages: () => void linkages.refetch(),
  };
}
