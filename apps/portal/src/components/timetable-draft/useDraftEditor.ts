/**
 * Editor state and actions for one draft (FR-008, FR-009, FR-011, FR-012).
 *
 * Every action addresses the draft only. Save and validate never touch the published
 * timetable; publish is a separate, deliberate call that the server re-validates at
 * commit. Conflicts (stale revision, not a draft any more, changed policy) put the
 * editor in a reload state instead of retrying silently.
 */
import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  TIMETABLE_DRAFT_MAX_SLOTS_PER_VERSION,
  TimetableDraftApiError,
  hasPendingIntent,
  intentKeys,
  timetableDraftKeys,
  usePublishTimetableDraft,
  useSaveTimetableDraftSlots,
  useTimetableDraft,
  useValidateTimetableDraft,
  type TimetableDraftOperation,
  type TimetableDraftSlotInput,
  type TimetablePublishedView,
  type TimetableValidationIssue,
} from '@/hooks/useTimetableDraft';
import { dropWorkingCopy, resolveWorkingSlots, writeWorkingCopy } from './working-copies';

export interface DraftEditorFailure {
  operation: TimetableDraftOperation;
  error: TimetableDraftApiError;
}

export function useDraftEditor(draftId: string) {
  const queryClient = useQueryClient();
  const { profile } = useAuth();
  const draftQuery = useTimetableDraft(draftId);
  const saveMutation = useSaveTimetableDraftSlots();
  const validateMutation = useValidateTimetableDraft();
  const publishMutation = usePublishTimetableDraft();

  const [, bump] = useState(0);
  const [failure, setFailure] = useState<DraftEditorFailure | null>(null);
  const [publishIssues, setPublishIssues] = useState<TimetableValidationIssue[] | null>(null);
  const [published, setPublished] = useState<TimetablePublishedView | null>(null);

  const draft = draftQuery.data ?? null;
  // Re-read on every render; `bump` re-renders after an in-memory edit.
  const working = draft
    ? resolveWorkingSlots(draft.id, draft.revision, draft.slot_count)
    : { slots: null, dirty: false };

  const conflict = failure !== null && failure.error.isConflict;

  const fail = useCallback((operation: TimetableDraftOperation, error: unknown) => {
    const normalized = error instanceof TimetableDraftApiError
      ? error
      : new TimetableDraftApiError(error instanceof Error ? error.message : 'Request failed', null, 400, null);
    setFailure({ operation, error: normalized });
    return normalized;
  }, []);

  const editSlots = useCallback(
    (next: TimetableDraftSlotInput[]) => {
      if (!draft) return;
      writeWorkingCopy(draft.id, { slots: next, syncedRevision: null });
      setPublishIssues(null);
      bump((n) => n + 1);
    },
    [draft],
  );

  const addSlot = useCallback(
    (slot: TimetableDraftSlotInput) => {
      if (!working.slots) return;
      if (working.slots.length >= TIMETABLE_DRAFT_MAX_SLOTS_PER_VERSION) {
        fail('save', new TimetableDraftApiError('slot cap', 'TIMETABLE.SLOT_LIMIT', 422, null));
        return;
      }
      editSlots([...working.slots, slot]);
    },
    [editSlots, fail, working.slots],
  );

  const removeSlot = useCallback(
    (slotNo: number) => {
      if (!working.slots) return;
      editSlots(working.slots.filter((_s, index) => index !== slotNo - 1));
    },
    [editSlots, working.slots],
  );

  const save = useCallback(async () => {
    if (!draft || !working.slots) return;
    setFailure(null);
    const slots = working.slots;
    try {
      const saved = await saveMutation.mutateAsync({ draft, slots });
      writeWorkingCopy(draft.id, { slots, syncedRevision: saved.revision });
      bump((n) => n + 1);
    } catch (error) {
      fail('save', error);
    }
  }, [draft, fail, saveMutation, working.slots]);

  const validate = useCallback(async () => {
    if (!draft) return;
    setFailure(null);
    setPublishIssues(null);
    try {
      await validateMutation.mutateAsync(draft.id);
    } catch (error) {
      fail('validate', error);
    }
  }, [draft, fail, validateMutation]);

  const publish = useCallback(async () => {
    if (!draft) return;
    setFailure(null);
    try {
      const result = await publishMutation.mutateAsync({ id: draft.id, revision: draft.revision });
      setPublished(result);
      setPublishIssues(null);
      dropWorkingCopy(draft.id);
    } catch (error) {
      const normalized = fail('publish', error);
      if (normalized.code === 'TIMETABLE.VALIDATION_FAILED') setPublishIssues(normalized.validationErrors);
      if (!normalized.outcomeUnknown) {
        // The server re-validated at commit; show its current view of the draft.
        void queryClient.invalidateQueries({ queryKey: timetableDraftKeys.draft(profile?.tenant_id ?? undefined, draft.id) });
      }
    }
  }, [draft, fail, profile?.tenant_id, publishMutation, queryClient]);

  /** Conflict recovery: drop local edits and read the draft again. */
  const reload = useCallback(async () => {
    if (draft) dropWorkingCopy(draft.id);
    setFailure(null);
    setPublishIssues(null);
    bump((n) => n + 1);
    await draftQuery.refetch();
  }, [draft, draftQuery]);

  const retryPending = Boolean(
    draft &&
      failure?.operation === 'publish' &&
      failure.error.outcomeUnknown &&
      hasPendingIntent(intentKeys.publish(draft.id, draft.revision)),
  );

  return {
    draftQuery,
    draft,
    slots: working.slots,
    dirty: working.dirty,
    failure,
    conflict,
    publishIssues,
    published,
    retryPending,
    busy: saveMutation.isPending || validateMutation.isPending || publishMutation.isPending,
    saving: saveMutation.isPending,
    validating: validateMutation.isPending,
    publishing: publishMutation.isPending,
    addSlot,
    removeSlot,
    save,
    validate,
    publish,
    reload,
    dismissFailure: () => setFailure(null),
  };
}

export type DraftEditorModel = ReturnType<typeof useDraftEditor>;
