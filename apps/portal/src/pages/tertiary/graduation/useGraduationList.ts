/**
 * Keyset-paged read of ONE graduation projection. Low data: no polling and no
 * refetch on focus; a result stays fresh for 60 s (no auto-refresh under 60 s).
 * A denied answer is not retried and renders the denied state.
 */
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  fetchGraduationPage,
  isGraduationDenied,
  type GraduationPage,
} from "./graduation-api";

export const GRADUATION_STALE_MS = 60_000;

export function useGraduationList<T>(
  path: string,
  organizationId: string | null,
  filters: Record<string, string | undefined> = {},
) {
  const query = useInfiniteQuery<GraduationPage<T>, unknown>({
    queryKey: ["tertiary-graduation", path, organizationId, filters],
    enabled: Boolean(organizationId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      fetchGraduationPage<T>(
        path,
        organizationId as string,
        (pageParam as string | null) ?? null,
        filters,
      ),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    staleTime: GRADUATION_STALE_MS,
    refetchInterval: false,
    refetchOnWindowFocus: false,
    retry: (count, error) => !isGraduationDenied(error) && count < 2,
  });
  const pages = query.data?.pages ?? [];
  return {
    rows: pages.flatMap((page) => page.data),
    historyTruncated: pages.some((page) => page.history_truncated === true),
    isLoading: query.isLoading,
    isError: query.isError,
    isDenied: query.isError && isGraduationDenied(query.error),
    error: query.error,
    retry: () => void query.refetch(),
    hasMore: Boolean(query.hasNextPage),
    loadMore: () => void query.fetchNextPage(),
    isLoadingMore: query.isFetchingNextPage,
  };
}

export type GraduationList<T> = ReturnType<typeof useGraduationList<T>>;
