/**
 * Timetable draft mutations (feature 89, FR-008/FR-009/FR-011/FR-012).
 *
 * Draft mutations update only the draft cache. They never invalidate a published
 * timetable query, because a draft edit cannot change what learners and staff see.
 * Only a successful publish refreshes the published views.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  createTimetableDraft,
  publishTimetableDraft,
  saveTimetableDraftSlots,
  validateTimetableDraft,
} from './api';
import type { TimetableDraftApiError } from './errors';
import { timetableDraftKeys } from './queries';
import type {
  TimetableDraftCreateInput,
  TimetableDraftSlotInput,
  TimetableDraftView,
  TimetablePublishedView,
} from './types';

/** Published-view query keys refreshed after a successful publication only. */
export const TIMETABLE_PUBLISHED_QUERY_PREFIXES = [
  ['timetable_current'],
  ['timetable-publication'],
  ['timetable_entries'],
  ['class_timetable'],
  ['teacher_timetable'],
  ['student_timetable'],
] as const;

function useDraftCacheWriter() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  return (view: TimetableDraftView) =>
    queryClient.setQueryData(timetableDraftKeys.draft(profile?.tenant_id, view.id), view);
}

export function useCreateTimetableDraft() {
  const write = useDraftCacheWriter();
  return useMutation<TimetableDraftView, TimetableDraftApiError, TimetableDraftCreateInput>({
    mutationFn: createTimetableDraft,
    onSuccess: write,
  });
}

export interface SaveTimetableDraftInput {
  draft: Pick<TimetableDraftView, 'id' | 'revision'>;
  slots: TimetableDraftSlotInput[];
}

/** Replace the draft's whole slot set (500 per request, 2,000 per version). */
export function useSaveTimetableDraftSlots() {
  const write = useDraftCacheWriter();
  return useMutation<TimetableDraftView, TimetableDraftApiError, SaveTimetableDraftInput>({
    mutationFn: ({ draft, slots }) => saveTimetableDraftSlots(draft, slots, write),
  });
}

export function useValidateTimetableDraft() {
  const write = useDraftCacheWriter();
  return useMutation<TimetableDraftView, TimetableDraftApiError, string>({
    mutationFn: validateTimetableDraft,
    onSuccess: write,
  });
}

/**
 * Publish the validated draft. A retried mutation (automatic on an unknown outcome,
 * or the editor pressing Retry) reuses the same intent_id, so a lost response can
 * never create a second published version.
 */
export function usePublishTimetableDraft() {
  const queryClient = useQueryClient();
  return useMutation<
    TimetablePublishedView,
    TimetableDraftApiError,
    Pick<TimetableDraftView, 'id' | 'revision'>
  >({
    mutationFn: publishTimetableDraft,
    retry: (failureCount, error) => error.outcomeUnknown && failureCount < 2,
    retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 2000),
    onSuccess: () => {
      void Promise.all(
        TIMETABLE_PUBLISHED_QUERY_PREFIXES.map((queryKey) =>
          queryClient.invalidateQueries({ queryKey: [...queryKey] }),
        ),
      );
    },
  });
}
