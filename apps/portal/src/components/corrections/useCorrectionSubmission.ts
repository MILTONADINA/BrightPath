/**
 * Feature 41 FR-008 / US-41.4: state of one "Correct with reason" attempt.
 *
 * Intent rules (no duplicate effect, no undo):
 * - one intent id + idempotency key per attempt, created on first open and
 *   reused by any repeat the outcome allows (e.g. after signing in again);
 * - indeterminate and unknown failures keep the same intent and offer no
 *   submit: the actor checks the outcome first;
 * - a version conflict keeps the typed reason; a new intent is created only
 *   once the caller has loaded a newer prior version (the domain resolver);
 * - committed ends the attempt. There is no undo; the next correction is a
 *   new attempt with a new intent and an empty reason.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { UxOutcome } from '@/components/states/view-state';
import type {
  CorrectionIntent,
  CorrectionPayload,
  CorrectionPhase,
  CorrectionSubmitResult,
} from './correction.types';
import { newOpaqueId, submitCorrection, type CorrectionHttp } from './correctionClient';

export interface UseCorrectionSubmissionArgs {
  http: CorrectionHttp;
  aggregatePath: string;
  recordId: string;
  priorVersionId: string;
  buildPayload: () => CorrectionPayload;
  onCommitted?: (result: CorrectionSubmitResult) => void;
}

export interface CorrectionSubmission {
  phase: CorrectionPhase;
  outcome: UxOutcome | null;
  reason: string;
  setReason: (value: string) => void;
  reasonError: string | null;
  canSubmit: boolean;
  submit: () => Promise<void>;
  /** Called when the dialog opens: starts a new attempt only after a commit. */
  begin: () => void;
  intent: CorrectionIntent | null;
}

export const REASON_REQUIRED_MESSAGE = 'Enter the reason for this correction.';

function makeIntent(forVersionId: string): CorrectionIntent {
  return { intentId: newOpaqueId(), idempotencyKey: newOpaqueId(), forVersionId };
}

export function useCorrectionSubmission(args: UseCorrectionSubmissionArgs): CorrectionSubmission {
  const { http, aggregatePath, recordId, priorVersionId, buildPayload, onCommitted } = args;
  const [phase, setPhase] = useState<CorrectionPhase>('editing');
  const [outcome, setOutcome] = useState<UxOutcome | null>(null);
  const [reason, setReasonState] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [intent, setIntent] = useState<CorrectionIntent | null>(null);
  const inFlight = useRef(false);
  /** Bumped when the record changes, so a late response cannot land on another record. */
  const attempt = useRef(0);

  // A different record is a different attempt: drop the old intent and outcome.
  useEffect(() => {
    attempt.current += 1;
    setIntent(null);
    setPhase('editing');
    setOutcome(null);
    setReasonState('');
    setReasonError(null);
  }, [aggregatePath, recordId]);

  const begin = useCallback(() => {
    if (intent && phase !== 'committed') return; // same attempt continues
    setIntent(makeIntent(priorVersionId));
    setPhase('editing');
    setOutcome(null);
    setReasonState('');
    setReasonError(null);
  }, [intent, phase, priorVersionId]);

  // After a conflict, a newer prior version (loaded by the domain resolver)
  // starts a new attempt against it; the typed reason is kept.
  useEffect(() => {
    if (phase === 'outcome' && outcome?.state === 'conflict' && intent && intent.forVersionId !== priorVersionId) {
      setIntent(makeIntent(priorVersionId));
      setPhase('editing');
      setOutcome(null);
    }
  }, [phase, outcome, intent, priorVersionId]);

  const setReason = useCallback((value: string) => {
    setReasonState(value);
    if (value.trim().length > 0) setReasonError(null);
  }, []);

  const canSubmit =
    intent !== null &&
    (phase === 'editing' || (phase === 'outcome' && outcome !== null && outcome.allowsRepeat));

  const submit = useCallback(async () => {
    if (!canSubmit || !intent || inFlight.current) return;
    if (reason.trim().length === 0) {
      setReasonError(REASON_REQUIRED_MESSAGE);
      return;
    }
    inFlight.current = true;
    const token = attempt.current;
    setPhase('submitting');
    try {
      const result = await submitCorrection(http, {
        aggregatePath,
        recordId,
        intentId: intent.intentId,
        idempotencyKey: intent.idempotencyKey,
        reason,
        payload: buildPayload(),
      });
      if (token !== attempt.current) return;
      setOutcome(result.outcome);
      if (result.outcome.state === 'committed') {
        setPhase('committed');
        onCommitted?.(result);
      } else {
        setPhase('outcome');
      }
    } finally {
      inFlight.current = false;
    }
  }, [canSubmit, intent, reason, http, aggregatePath, recordId, buildPayload, onCommitted]);

  return { phase, outcome, reason, setReason, reasonError, canSubmit, submit, begin, intent };
}
