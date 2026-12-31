import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchCohortChoices, fetchStaffChoices, fetchYearChoices } from '@/lib/api/academic-choices';
import type { VersionPage } from '@/lib/api/academic-versions';

export interface Choice {
  value: string;
  label: string;
}

/** One server list, page by page. `rows` is only meaningful once `loaded`. */
function useServerList<T>(key: string, fetchPage: (cursor?: string) => Promise<VersionPage<T>>, online: boolean) {
  const query = useInfiniteQuery({
    queryKey: [key],
    enabled: online,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    getNextPageParam: (last) => (last.meta?.hasMore ? (last.meta.nextCursor ?? undefined) : undefined),
    retry: false,
  });
  return {
    rows: query.data?.pages.flatMap((page) => page.data) ?? [],
    loaded: query.data !== undefined,
    loading: query.isFetching,
    error: query.isError ? query.error : null,
    hasMore: query.hasNextPage,
    retry: () => void (query.data ? query.fetchNextPage() : query.refetch()),
    more: () => void query.fetchNextPage(),
  };
}

export type ServerList = Omit<ReturnType<typeof useServerList>, 'rows'>;

export function useYearChoices(online: boolean) {
  return useServerList('academic-year-choices', fetchYearChoices, online);
}

/** Years that have a calendar published at this school; the value is that calendar version. */
export function useCalendarChoices(online: boolean) {
  const list = useYearChoices(online);
  const choices: Choice[] = list.rows.flatMap((year) => year.published_calendar
    ? [{ value: year.published_calendar.id, label: `${year.name}, calendar version ${year.published_calendar.version_no}` }]
    : []);
  return { ...list, choices };
}

export function useStaffChoices(online: boolean) {
  const list = useServerList('academic-staff-choices', fetchStaffChoices, online);
  const choices: Choice[] = list.rows.map((s) => ({ value: s.id, label: `${s.name} (${s.staff_number})` }));
  return { ...list, choices };
}

export function useCohortChoices(online: boolean) {
  const list = useServerList('academic-cohort-choices', fetchCohortChoices, online);
  const choices: Choice[] = list.rows.map((c) => ({
    value: c.id,
    label: `${c.name}, level ${c.level_code}, version ${c.version_no}`,
  }));
  return { ...list, choices };
}

/** A transition form keeps its reviewed value selectable when the list does not hold it. */
export function withCurrent(choices: Choice[], current: string, label: string): Choice[] {
  return choices.some((c) => c.value === current) ? choices : [{ value: current, label }, ...choices];
}
