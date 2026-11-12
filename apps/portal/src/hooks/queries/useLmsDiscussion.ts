/**
 * React Query hooks for LMS discussion threads and moderation (feature 67).
 *
 * Reads render the server's moderation projection; nothing is hidden or
 * revealed client-side. Mutations are online-only (release 1): they are never
 * queued, never retried automatically, and a retry by the user reuses the
 * caller-held intent id so the server returns the recorded transition.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  appealLmsModeration,
  blockLmsParticipant,
  correctLmsContribution,
  endorseLmsAnswer,
  escalateLmsContribution,
  fetchLmsThread,
  lockLmsTopic,
  pinLmsContribution,
  postLmsReply,
  quarantineLmsContribution,
  reopenLmsTopic,
  reportLmsContribution,
  type LmsBlockInput,
  type LmsCorrectInput,
  type LmsEscalateInput,
  type LmsEscalationReceipt,
  type LmsReplyInput,
  type LmsThreadCursor,
  type LmsThreadPage,
  type LmsTransitionInput,
  type LmsTransitionView,
} from '@/lib/api/lms/discussion';

export const lmsDiscussionKeys = {
  all: ['lms', 'discussion'] as const,
  thread: (topicId: string) => [...lmsDiscussionKeys.all, 'thread', topicId] as const,
};

/** One keyset-paged thread read; stale moderation state is never cached long. */
export function useLmsThread(topicId: string) {
  return useInfiniteQuery<
    LmsThreadPage,
    unknown,
    InfiniteData<LmsThreadPage, LmsThreadCursor | null>,
    ReturnType<typeof lmsDiscussionKeys.thread>,
    LmsThreadCursor | null
  >({
    queryKey: lmsDiscussionKeys.thread(topicId),
    queryFn: ({ pageParam }) => fetchLmsThread(topicId, pageParam),
    initialPageParam: null,
    getNextPageParam: (last) => last.next_cursor,
    enabled: !!topicId,
    staleTime: 0,
    // A refusal (403/404/409/503) is an answer, not a transient failure.
    retry: false,
  });
}

/** Every feature-67 transition the portal can request. */
export type LmsDiscussionOperation =
  | 'report'
  | 'quarantine'
  | 'escalate'
  | 'correct'
  | 'block'
  | 'appeal'
  | 'pin'
  | 'endorse'
  | 'lock'
  | 'reopen';

export type LmsDiscussionActionVariables =
  | { operation: 'report' | 'quarantine' | 'appeal' | 'pin' | 'endorse' | 'lock' | 'reopen'; targetId: string; input: LmsTransitionInput; intentId: string }
  | { operation: 'escalate'; targetId: string; input: LmsEscalateInput; intentId: string }
  | { operation: 'correct'; targetId: string; input: LmsCorrectInput; intentId: string }
  | { operation: 'block'; targetId: string; input: LmsBlockInput; intentId: string };

export type LmsDiscussionActionResult = LmsTransitionView | LmsEscalationReceipt;

function runAction(v: LmsDiscussionActionVariables): Promise<LmsDiscussionActionResult> {
  switch (v.operation) {
    case 'report':
      return reportLmsContribution(v.targetId, v.input, v.intentId);
    case 'quarantine':
      return quarantineLmsContribution(v.targetId, v.input, v.intentId);
    case 'escalate':
      return escalateLmsContribution(v.targetId, v.input, v.intentId);
    case 'correct':
      return correctLmsContribution(v.targetId, v.input, v.intentId);
    case 'block':
      return blockLmsParticipant(v.targetId, v.input, v.intentId);
    case 'appeal':
      return appealLmsModeration(v.targetId, v.input, v.intentId);
    case 'pin':
      return pinLmsContribution(v.targetId, v.input, v.intentId);
    case 'endorse':
      return endorseLmsAnswer(v.targetId, v.input, v.intentId);
    case 'lock':
      return lockLmsTopic(v.targetId, v.input, v.intentId);
    case 'reopen':
      return reopenLmsTopic(v.targetId, v.input, v.intentId);
  }
}

/**
 * One moderation or curation transition. On success or on any refusal the
 * thread is re-read, so the page shows the server's state, not a guess.
 */
export function useLmsDiscussionAction(topicId: string) {
  const queryClient = useQueryClient();
  return useMutation<LmsDiscussionActionResult, unknown, LmsDiscussionActionVariables>({
    mutationFn: runAction,
    retry: false,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: lmsDiscussionKeys.thread(topicId) });
    },
  });
}

export interface LmsReplyVariables {
  input: LmsReplyInput;
  intentId: string;
}

/** Create one reply; the receipt is idempotent on the intent id. */
export function useLmsReply(topicId: string) {
  const queryClient = useQueryClient();
  return useMutation<LmsTransitionView, unknown, LmsReplyVariables>({
    mutationFn: ({ input, intentId }) => postLmsReply(topicId, input, intentId),
    retry: false,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: lmsDiscussionKeys.thread(topicId) });
    },
  });
}
