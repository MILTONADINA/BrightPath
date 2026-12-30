/**
 * Per-learner draft editing state (FR-004, FR-018).
 *
 * - A score is saved only by the explicit Save action: focus, blur, scroll
 *   and navigation never write.
 * - A short-window throttle (429) on that save is retried once for the same
 *   intent, after the server-stated wait; the request is idempotent.
 * - The typed value is preserved on every error.
 * - A retry of the SAME authored payload reuses the same intent id, so a
 *   lost response collapses to one version on the server.
 * - GRADE.VERSION.STALE_BASE / GRADE.SCALE.CHANGED open a conflict that shows
 *   both the authored intent and the current server version; nothing is
 *   overwritten automatically.
 */
import { useCallback, useRef, useState } from 'react';
import {
  GRADE_ERROR,
  fetchGradeDraftCohort,
  newGradeIntentId,
  readGradeFailure,
  saveGradeDraft,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-drafts';
import { retryOnceWhenThrottled } from '@/lib/api/throttle-retry';
import { draftPayloadKey, validateScoreInput } from './grade-entry-model';

export type CellStatus = 'idle' | 'saving' | 'saved' | 'unknown' | 'error';

export interface DraftCell {
  /** Raw text as typed; '' means "not entered". */
  input: string;
  dirty: boolean;
  status: CellStatus;
  error: string | null;
}

export interface DraftConflict {
  learnerId: string;
  code: string;
  authored: { value: string | null; baseVersion: number | null; draftedMax: string };
  current: GradeVersionView | null;
}

interface PendingIntent {
  intentId: string;
  payloadKey: string;
}

const CONFLICT_CODES: readonly string[] = [
  GRADE_ERROR.STALE_BASE,
  GRADE_ERROR.SCALE_CHANGED,
  GRADE_ERROR.CONCURRENT_CHANGE,
];

const REFUSAL_TEXT: Record<string, string> = {
  [GRADE_ERROR.OUT_OF_RANGE]: 'The score is outside the assessment range',
  [GRADE_ERROR.NOT_ON_ROSTER]: 'This learner is not on the assessment roster',
  [GRADE_ERROR.INVALID_TRANSITION]:
    'This grade is no longer a draft and cannot be edited here',
  [GRADE_ERROR.CAPABILITY_NOT_GRANTED]: 'You are not allowed to save grade drafts',
  [GRADE_ERROR.POLICY_NOT_SIGNED]:
    "The school's assessment policy is not signed; drafts cannot be saved",
  [GRADE_ERROR.ASSESSMENT_NOT_FOUND]: 'This assessment is not available',
};

export const EMPTY_CELL: DraftCell = { input: '', dirty: false, status: 'idle', error: null };

export interface UseGradeDraftCellsArgs {
  assessmentId: string;
  maxValue: string | null;
  current: (learnerId: string) => GradeVersionView | null;
  onVersion: (view: GradeVersionView) => void;
  onAssignmentLost: () => void;
}

export function useGradeDraftCells(args: UseGradeDraftCellsArgs) {
  const { assessmentId, maxValue, current, onVersion, onAssignmentLost } = args;
  const [cells, setCells] = useState<Record<string, DraftCell>>({});
  const [conflict, setConflict] = useState<DraftConflict | null>(null);
  const intents = useRef(new Map<string, PendingIntent>());

  const cellOf = useCallback(
    (learnerId: string): DraftCell => {
      const cell = cells[learnerId];
      if (cell) return cell;
      const view = current(learnerId);
      return { ...EMPTY_CELL, input: view?.value ?? '' };
    },
    [cells, current],
  );

  const patch = useCallback((learnerId: string, next: Partial<DraftCell>) => {
    setCells((prev) => {
      const base = prev[learnerId] ?? { ...EMPTY_CELL, input: current(learnerId)?.value ?? '' };
      return { ...prev, [learnerId]: { ...base, ...next } };
    });
  }, [current]);

  const edit = useCallback(
    (learnerId: string, input: string) =>
      patch(learnerId, { input, dirty: true, status: 'idle', error: null }),
    [patch],
  );

  const save = useCallback(
    async (learnerId: string) => {
      const cell = cellOf(learnerId);
      const checked = validateScoreInput(cell.input, maxValue);
      if (!checked.ok || maxValue === null) {
        patch(learnerId, { status: 'error', error: checked.ok ? 'The maximum score is not available' : checked.error });
        return;
      }
      const baseVersion = current(learnerId)?.version ?? null;
      const payloadKey = draftPayloadKey(checked.value, baseVersion, maxValue);
      const prior = intents.current.get(learnerId);
      const intentId = prior?.payloadKey === payloadKey ? prior.intentId : newGradeIntentId();
      intents.current.set(learnerId, { intentId, payloadKey });
      patch(learnerId, { status: 'saving', error: null });
      try {
        // Safe to repeat: the body and the Idempotency-Key carry the same
        // `intent_id` and `base_version` binds the version this entry was
        // authored against, so a repeated PUT can never create a second
        // version. A short-window 429 (the backend's `Retry-After-short`) is
        // therefore retried once after the stated seconds instead of telling
        // the teacher their draft was not saved; a second 429 is surfaced.
        const view = await retryOnceWhenThrottled(() => saveGradeDraft({
          assessmentId, learnerId, intentId, baseVersion,
          value: checked.value, draftedMaxValue: maxValue,
        }));
        intents.current.delete(learnerId);
        onVersion(view);
        patch(learnerId, { input: view.value ?? '', dirty: false, status: 'saved', error: null });
      } catch (error) {
        const failure = readGradeFailure(error);
        if (failure.kind === 'unknown' || failure.status >= 500) {
          // Outcome unknown: keep the intent so a retry cannot duplicate.
          patch(learnerId, {
            status: 'unknown',
            error: 'Save outcome unknown: the server may have saved it. Your entry is kept; Retry save sends the same request and cannot save it twice.',
          });
          return;
        }
        intents.current.delete(learnerId);
        const code = failure.code ?? '';
        if (code === GRADE_ERROR.ASSIGNMENT_REQUIRED) {
          patch(learnerId, { status: 'error', error: 'Your assignment for this class and subject changed' });
          onAssignmentLost();
          return;
        }
        if (CONFLICT_CODES.includes(code)) {
          let latest: GradeVersionView | null = null;
          try {
            // The cohort read (BP-GRADE-DRAFT-001) is the one version read a
            // grant-only teacher holds; per-learner history is not theirs.
            const cohort = await fetchGradeDraftCohort(assessmentId);
            latest = cohort.latest_versions.find((v) => v.learner_id === learnerId) ?? null;
          } catch {
            latest = null;
          }
          patch(learnerId, { status: 'error', error: 'Conflict: review both versions' });
          setConflict({
            learnerId,
            code,
            authored: { value: checked.value, baseVersion, draftedMax: maxValue },
            current: latest,
          });
          return;
        }
        patch(learnerId, {
          status: 'error',
          error: REFUSAL_TEXT[code] ?? 'The draft was not saved. Your entry is kept.',
        });
      }
    },
    [assessmentId, cellOf, current, maxValue, onAssignmentLost, onVersion, patch],
  );

  /** Keep the authored value and edit on top of the current server version. */
  const keepMine = useCallback(() => {
    if (!conflict) return;
    if (conflict.current) onVersion(conflict.current);
    patch(conflict.learnerId, {
      input: conflict.authored.value ?? '',
      dirty: true,
      status: 'idle',
      error: 'Rebased on the current version; review and Save again',
    });
    setConflict(null);
  }, [conflict, onVersion, patch]);

  /** Drop the authored value and show the current server version. */
  const takeServer = useCallback(() => {
    if (!conflict) return;
    if (conflict.current) onVersion(conflict.current);
    patch(conflict.learnerId, {
      input: conflict.current?.value ?? '',
      dirty: false,
      status: 'idle',
      error: null,
    });
    setConflict(null);
  }, [conflict, onVersion, patch]);

  const hasUnsavedEdit = useCallback(
    (learnerId: string) => cells[learnerId]?.dirty === true,
    [cells],
  );

  /** Mark a row as matching a version the server just returned. */
  const settle = useCallback(
    (view: GradeVersionView) => {
      intents.current.delete(view.learner_id);
      patch(view.learner_id, { input: view.value ?? '', dirty: false, status: 'saved', error: null });
    },
    [patch],
  );

  return { cellOf, edit, save, settle, conflict, keepMine, takeServer, hasUnsavedEdit };
}
