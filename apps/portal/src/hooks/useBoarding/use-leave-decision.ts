/**
 * Boarding leave request and decision hooks (US-06.5, FR-005, FR-012).
 *
 * Each mutation takes the attempt's intent as a variable; the caller creates it
 * once per user attempt and passes the same one on a retry. No hook here writes
 * a client-side audit row or a toast: the server writes the audit fact in the
 * same transaction, and the screen shows outcomes in its own live region.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createLeaveRequest,
  decideLeave,
  fetchLeaveCustodySnapshot,
  listLeaveRequests,
  reviewLeaveDecision,
  type CreateLeaveRequestInput,
  type DecideLeaveInput,
  type LeaveReviewKind,
  type LeaveStatus,
  type ReviewLeaveInput,
} from '@/lib/api/boarding/leave-decisions';
import type { MutationIntent } from '@/lib/api/boarding/intent';

export const LEAVE_REQUESTS_KEY = ['boarding', 'leave-requests'] as const;

export function useLeaveRequestsPage(status?: LeaveStatus, after?: string) {
  return useQuery({
    queryKey: [...LEAVE_REQUESTS_KEY, status ?? 'all', after ?? 'first'],
    queryFn: () => listLeaveRequests({ status, after }),
    retry: false,
  });
}

/** Always fetched fresh: the approver must decide on the current custody facts. */
export function useLeaveCustodySnapshot(leaveId: string | null) {
  return useQuery({
    queryKey: ['boarding', 'leave-custody-snapshot', leaveId],
    queryFn: () => fetchLeaveCustodySnapshot(leaveId as string),
    enabled: leaveId !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export interface WithIntent<T> {
  input: T;
  intent: MutationIntent;
}

export function useCreateLeaveRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, intent }: WithIntent<CreateLeaveRequestInput>) =>
      createLeaveRequest(input, intent),
    retry: false,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: LEAVE_REQUESTS_KEY });
    },
  });
}

export function useDecideLeave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ leaveId, input, intent }: WithIntent<DecideLeaveInput> & { leaveId: string }) =>
      decideLeave(leaveId, input, intent),
    retry: false,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: LEAVE_REQUESTS_KEY });
    },
  });
}

export function useReviewLeaveDecision() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      leaveId,
      kind,
      input,
      intent,
    }: WithIntent<ReviewLeaveInput> & { leaveId: string; kind: LeaveReviewKind }) =>
      reviewLeaveDecision(leaveId, kind, input, intent),
    retry: false,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: LEAVE_REQUESTS_KEY });
    },
  });
}
