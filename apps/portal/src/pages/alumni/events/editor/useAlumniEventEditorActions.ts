/**
 * Save and publish actions for the feature 46 editor. Each logical action
 * keeps one intent id; a failure with an unknown outcome keeps the exact
 * request so "Check status" replays it (the server answers a replay with the
 * original result and never creates a second record). While an outcome is
 * unknown, no new save or publish is offered.
 */
import { useState } from 'react';
import {
  useAlumniEventIntent,
  useCreateAlumniEventDraft,
  usePublishAlumniEventVersion,
  useVersionAlumniEvent,
} from '@/hooks/useAlumniEventSetup';
import type {
  AlumniEventDraftInput,
  AlumniEventVersionInput,
  AlumniEventView,
} from '@/lib/api/alumni-event-setup';
import { readAlumniEventProblem, type AlumniEventProblem } from './alumniEventProblem';
import { fieldsFromForm, type AlumniEventEditorForm } from './alumniEventEditorForm';

type EditorAction =
  | { kind: 'create'; input: AlumniEventDraftInput; intentId: string }
  | { kind: 'version'; eventId: string; input: AlumniEventVersionInput; intentId: string }
  | { kind: 'publish'; eventId: string; version: number; intentId: string };

interface Options {
  eventId: string | null;
  currentVersion: number | null;
  organizationId: string | null;
  form: AlumniEventEditorForm;
  onSettled: (view: AlumniEventView, kind: EditorAction['kind']) => void;
  onConflict: () => void;
}

export function useAlumniEventEditorActions({
  eventId,
  currentVersion,
  organizationId,
  form,
  onSettled,
  onConflict,
}: Options) {
  const saveIntent = useAlumniEventIntent();
  const publishIntent = useAlumniEventIntent();
  const create = useCreateAlumniEventDraft();
  const version = useVersionAlumniEvent();
  const publishMutation = usePublishAlumniEventVersion();
  const [problem, setProblem] = useState<AlumniEventProblem | null>(null);
  const [pendingAction, setPendingAction] = useState<EditorAction | null>(null);
  const pending = create.isPending || version.isPending || publishMutation.isPending;

  const run = async (action: EditorAction) => {
    const keeper = action.kind === 'publish' ? publishIntent : saveIntent;
    setProblem(null);
    setPendingAction(action);
    try {
      const view =
        action.kind === 'create'
          ? await create.mutateAsync({ input: action.input, intentId: action.intentId })
          : action.kind === 'version'
            ? await version.mutateAsync({ eventId: action.eventId, input: action.input, intentId: action.intentId })
            : await publishMutation.mutateAsync({
                eventId: action.eventId,
                version: action.version,
                intentId: action.intentId,
              });
      keeper.settle();
      setPendingAction(null);
      onSettled(view, action.kind);
    } catch (error) {
      const next = readAlumniEventProblem(error);
      const unknownOutcome = next.kind === 'indeterminate' || next.kind === 'offline';
      if (!unknownOutcome) {
        keeper.settle();
        setPendingAction(null);
      }
      setProblem(next);
      if (next.kind === 'conflict') onConflict();
    }
  };

  const save = () => {
    const fields = fieldsFromForm(form);
    if (!eventId) {
      if (!organizationId) return;
      const input: AlumniEventDraftInput = { ...fields, organization_id: organizationId };
      void run({ kind: 'create', input, intentId: saveIntent.intentFor({ create: input }) });
      return;
    }
    if (currentVersion === null) return;
    const input: AlumniEventVersionInput = { ...fields, expected_version: currentVersion };
    void run({ kind: 'version', eventId, input, intentId: saveIntent.intentFor({ eventId, input }) });
  };

  const publish = () => {
    if (!eventId || currentVersion === null) return;
    const exact = currentVersion;
    void run({
      kind: 'publish',
      eventId,
      version: exact,
      intentId: publishIntent.intentFor({ eventId, version: exact }),
    });
  };

  /** Replays the exact unresolved request with the same intent id. */
  const checkStatus = () => {
    if (pendingAction) void run(pendingAction);
  };

  const clearProblem = () => setProblem(null);
  const unresolved = Boolean(pendingAction) && (problem?.kind === 'indeterminate' || problem?.kind === 'offline');

  return { save, publish, checkStatus, clearProblem, problem, pending, unresolved };
}
