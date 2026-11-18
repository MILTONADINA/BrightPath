/**
 * React Query hooks for feature-67 forum and topic lists, topic draft and
 * publication.
 *
 * Lists are keyset-paged and server-filtered; a refusal is an answer, not a
 * transient failure, so reads are not retried. Online-only (release 1):
 * `networkMode: 'always'` makes an offline mutation fail at once instead of
 * pausing and replaying later, and `retry: false` keeps one user action to one
 * request; nothing is queued.
 */

import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type InfiniteData,
} from '@tanstack/react-query';
import {
  draftLmsTopic,
  fetchLmsForums,
  fetchLmsForumTopics,
  publishLmsTopic,
  type LmsForumPage,
  type LmsKeysetCursor,
  type LmsTopicDraftInput,
  type LmsTopicPage,
  type LmsTopicPublishInput,
  type LmsForumTopicState,
  type LmsTransitionView,
} from '@/lib/api/lms/topics';

export const lmsTopicKeys = {
  all: ['lms', 'topics'] as const,
  topic: (topicId: string) => ['lms', 'topics', topicId] as const,
  forums: () => ['lms', 'topics', 'forums'] as const,
  forumTopics: (forumId: string) => ['lms', 'topics', 'forum', forumId] as const,
};

/** GET /lms/forums, one keyset page at a time. */
export function useLmsForums() {
  return useInfiniteQuery<
    LmsForumPage,
    unknown,
    InfiniteData<LmsForumPage, LmsKeysetCursor | null>,
    ReturnType<typeof lmsTopicKeys.forums>,
    LmsKeysetCursor | null
  >({
    queryKey: lmsTopicKeys.forums(),
    queryFn: ({ pageParam }) => fetchLmsForums(pageParam),
    initialPageParam: null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
    staleTime: 0,
  });
}

/** GET /lms/forums/:forumId/topics, one keyset page at a time. */
export function useLmsForumTopics(forumId: string) {
  return useInfiniteQuery<
    LmsTopicPage,
    unknown,
    InfiniteData<LmsTopicPage, LmsKeysetCursor | null>,
    ReturnType<typeof lmsTopicKeys.forumTopics>,
    LmsKeysetCursor | null
  >({
    queryKey: lmsTopicKeys.forumTopics(forumId),
    queryFn: ({ pageParam }) => fetchLmsForumTopics(forumId, pageParam),
    initialPageParam: null,
    getNextPageParam: (last) => last.next_cursor,
    enabled: Boolean(forumId),
    retry: false,
    staleTime: 0,
  });
}

export function useDraftLmsTopic() {
  return useMutation<LmsForumTopicState, unknown, LmsTopicDraftInput>({
    mutationFn: draftLmsTopic,
    networkMode: 'always',
    retry: false,
  });
}

export function usePublishLmsTopic() {
  const queryClient = useQueryClient();
  return useMutation<LmsTransitionView, unknown, LmsTopicPublishInput>({
    mutationFn: publishLmsTopic,
    networkMode: 'always',
    retry: false,
    // A published topic changes the server's lists; re-read them.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: lmsTopicKeys.all });
    },
  });
}
