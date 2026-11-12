/**
 * React Query hooks for feature-67 topic draft and publication.
 *
 * Online-only (release 1): `networkMode: 'always'` makes an offline attempt
 * fail at once instead of pausing and replaying later, and `retry: false`
 * keeps one user action to one request; nothing is queued.
 */

import { useMutation } from '@tanstack/react-query';
import {
  draftLmsTopic,
  publishLmsTopic,
  type LmsTopicDraftInput,
  type LmsTopicPublishInput,
  type LmsTransitionView,
} from '@/lib/api/lms/topics';

export const lmsTopicKeys = {
  all: ['lms', 'topics'] as const,
  topic: (topicId: string) => ['lms', 'topics', topicId] as const,
};

export function useDraftLmsTopic() {
  return useMutation<LmsTransitionView, unknown, LmsTopicDraftInput>({
    mutationFn: draftLmsTopic,
    networkMode: 'always',
    retry: false,
  });
}

export function usePublishLmsTopic() {
  return useMutation<LmsTransitionView, unknown, LmsTopicPublishInput>({
    mutationFn: publishLmsTopic,
    networkMode: 'always',
    retry: false,
  });
}
