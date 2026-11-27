/**
 * React Query hooks for feature-67 sequential unlocking.
 *
 * The unlock state is always read from the server and never cached across a
 * mutation: saving a graph or recording an override invalidates it. Online
 * only: mutations fail at once when offline and are never retried or queued.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  fetchLmsOverrideHistory,
  fetchLmsPrerequisiteGraph,
  fetchLmsUnlockState,
  recordLmsUnlockOverride,
  saveLmsPrerequisiteGraph,
  type LmsGraphSaveInput,
  type LmsGraphSaveResult,
  type LmsOverrideCursor,
  type LmsOverrideHistoryPage,
  type LmsUnlockOverrideInput,
  type LmsUnlockOverrideResult,
} from '@/lib/api/lms/unlocking';

export const lmsUnlockingKeys = {
  all: ['lms', 'unlocking'] as const,
  state: (courseId: string, organizationId: string) =>
    ['lms', 'unlocking', 'state', courseId, organizationId] as const,
  prerequisites: (courseId: string, organizationId: string) =>
    ['lms', 'unlocking', 'prerequisites', courseId, organizationId] as const,
  overrides: (courseId: string, organizationId: string) =>
    ['lms', 'unlocking', 'overrides', courseId, organizationId] as const,
};

/** Every unlocking read of one course; a save or override re-reads all of them. */
function invalidateCourse(
  queryClient: ReturnType<typeof useQueryClient>,
  courseId: string,
  organizationId: string,
) {
  for (const key of [
    lmsUnlockingKeys.state(courseId, organizationId),
    lmsUnlockingKeys.prerequisites(courseId, organizationId),
    lmsUnlockingKeys.overrides(courseId, organizationId),
  ]) {
    void queryClient.invalidateQueries({ queryKey: key });
  }
}

export function useLmsUnlockState(courseId?: string, organizationId?: string) {
  return useQuery({
    queryKey: lmsUnlockingKeys.state(courseId ?? '', organizationId ?? ''),
    queryFn: () => fetchLmsUnlockState(courseId as string, organizationId as string),
    enabled: Boolean(courseId && organizationId),
    retry: false,
    staleTime: 0,
  });
}

/**
 * GET /lms/courses/:id/prerequisites. Enabled only when the caller holds the
 * server-granted graph-write capability (the page passes `enabled`).
 */
export function useLmsPrerequisiteGraph(courseId: string, organizationId: string, enabled: boolean) {
  return useQuery({
    queryKey: lmsUnlockingKeys.prerequisites(courseId, organizationId),
    queryFn: () => fetchLmsPrerequisiteGraph(courseId, organizationId),
    enabled: enabled && Boolean(courseId && organizationId),
    retry: false,
    staleTime: 0,
  });
}

/** GET /lms/courses/:id/overrides. Enabled only with the override capability. */
export function useLmsOverrideHistory(courseId: string, organizationId: string, enabled: boolean) {
  return useInfiniteQuery<
    LmsOverrideHistoryPage,
    unknown,
    InfiniteData<LmsOverrideHistoryPage, LmsOverrideCursor | null>,
    ReturnType<typeof lmsUnlockingKeys.overrides>,
    LmsOverrideCursor | null
  >({
    queryKey: lmsUnlockingKeys.overrides(courseId, organizationId),
    queryFn: ({ pageParam }) => fetchLmsOverrideHistory(courseId, organizationId, pageParam),
    initialPageParam: null,
    getNextPageParam: (last) => last.next_cursor,
    enabled: enabled && Boolean(courseId && organizationId),
    retry: false,
    staleTime: 0,
  });
}

export function useSaveLmsPrerequisiteGraph() {
  const queryClient = useQueryClient();
  return useMutation<LmsGraphSaveResult, unknown, LmsGraphSaveInput>({
    mutationFn: saveLmsPrerequisiteGraph,
    networkMode: 'always',
    retry: false,
    onSuccess: (_result, input) => {
      invalidateCourse(queryClient, input.courseId, input.organizationId);
    },
  });
}

export function useRecordLmsUnlockOverride() {
  const queryClient = useQueryClient();
  return useMutation<LmsUnlockOverrideResult, unknown, LmsUnlockOverrideInput>({
    mutationFn: recordLmsUnlockOverride,
    networkMode: 'always',
    retry: false,
    onSuccess: (_result, input) => {
      invalidateCourse(queryClient, input.courseId, input.organizationId);
    },
  });
}
