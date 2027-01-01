import { useInfiniteQuery } from '@tanstack/react-query';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { fetchClassTeacherStaff } from '@/lib/api/academic-setup';
import { fetchCohortChoices, fetchStaffChoices, fetchYearChoices } from '@/lib/api/academic-choices';
import type { VersionPage } from '@/lib/api/academic-versions';

export interface Choice {
  value: string;
  label: string;
}

/**
 * One server list, page by page, asked for only while admitted; `blocked` says
 * which permission is missing. `rows` is only meaningful once `loaded`. The
 * control is not the authorization.
 */
function useServerList<T>(
  key: string,
  fetchPage: (cursor?: string) => Promise<VersionPage<T>>,
  online: boolean,
  admitted: boolean,
  permission: string,
) {
  const query = useInfiniteQuery({
    queryKey: [key],
    enabled: online && admitted,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    getNextPageParam: (last) => (last.meta?.hasMore ? (last.meta.nextCursor ?? undefined) : undefined),
    retry: false,
  });
  return {
    blocked: admitted ? null : `Choosing from this list needs the ${permission} permission.`,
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
  const calendar = useIsOperationAdmitted('BP-ACADEMIC-CALENDAR-001');
  const cohort = useIsOperationAdmitted('BP-ACADEMIC-COHORT-001');
  return useServerList('academic-year-choices', fetchYearChoices, online, calendar || cohort, 'school calendar or cohort');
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
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-ASSIGNMENT-001');
  const list = useServerList('academic-staff-choices', fetchStaffChoices, online, admitted, 'teaching assignment');
  const choices: Choice[] = list.rows.map((s) => ({ value: s.id, label: `${s.name} (${s.staff_number})` }));
  return { ...list, choices };
}

/** Pass the acting school where it can change, so no other school's page is shown. */
export function useCohortChoices(online: boolean, school = '') {
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-COHORT-001');
  const list = useServerList(`academic-cohort-choices:${school}`, fetchCohortChoices, online, admitted, 'cohort');
  const choices: Choice[] = list.rows.map((c) => ({
    value: c.id,
    label: `${c.name}, level ${c.level_code}, version ${c.version_no}`,
  }));
  return { ...list, choices };
}

/** Who may be named class teacher: the school's live staff only. */
export function useClassTeacherStaffChoices(online: boolean) {
  const admitted = useIsOperationAdmitted('BP-ACADEMIC-ASSIGNMENT-001');
  const list = useServerList('academic-class-teacher-staff', fetchClassTeacherStaff, online, admitted, 'teaching assignment');
  const choices: Choice[] = list.rows.map((s) => ({ value: s.id, label: s.display_name ?? 'Name not recorded' }));
  return { ...list, choices };
}

/** A transition form keeps its reviewed value selectable when the list does not hold it. */
export function withCurrent(choices: Choice[], current: string, label: string): Choice[] {
  return choices.some((c) => c.value === current) ? choices : [{ value: current, label }, ...choices];
}
