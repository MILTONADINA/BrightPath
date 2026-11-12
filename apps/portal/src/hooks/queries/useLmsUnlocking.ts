/**
 * React Query hooks for feature-67 sequential unlocking.
 *
 * The unlock state is always read from the server and never cached across a
 * mutation: saving a graph or recording an override invalidates it. Online
 * only: mutations fail at once when offline and are never retried or queued.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchLmsUnlockState,
  recordLmsUnlockOverride,
  saveLmsPrerequisiteGraph,
  type LmsGraphSaveInput,
  type LmsGraphSaveResult,
  type LmsUnlockOverrideInput,
  type LmsUnlockOverrideResult,
} from '@/lib/api/lms/unlocking';

export const lmsUnlockingKeys = {
  all: ['lms', 'unlocking'] as const,
  state: (courseId: string, organizationId: string) =>
    ['lms', 'unlocking', 'state', courseId, organizationId] as const,
};

export function useLmsUnlockState(courseId?: string, organizationId?: string) {
  return useQuery({
    queryKey: lmsUnlockingKeys.state(courseId ?? '', organizationId ?? ''),
    queryFn: () => fetchLmsUnlockState(courseId as string, organizationId as string),
    enabled: Boolean(courseId && organizationId),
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
      void queryClient.invalidateQueries({
        queryKey: lmsUnlockingKeys.state(input.courseId, input.organizationId),
      });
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
      void queryClient.invalidateQueries({
        queryKey: lmsUnlockingKeys.state(input.courseId, input.organizationId),
      });
    },
  });
}
