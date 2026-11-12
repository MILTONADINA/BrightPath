/**
 * Feature 40 FR-008: state machine behind EffectConfirmationDialog.
 *
 * - The committed body carries the preview's own `effect_digest` verbatim as
 *   `confirmed_effect_digest`; nothing else in the client stands for
 *   authority.
 * - One Idempotency-Key / intent per confirmed digest: a network retry of the
 *   same confirmation reuses it, a re-reviewed (new) digest mints a new one,
 *   so a stale confirmation is never replayed under another key's effect.
 * - 409 UX.CONFIRMATION.STALE asks the user to review again; it never
 *   auto-retries with the new digest.
 * - An ambiguous answer becomes UNKNOWN_OUTCOME: confirm is withdrawn and only
 *   check-status by the original reference is offered.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildConfirmedCommit,
  classifyCommitError,
  exactLiteralMatches,
  isConfirmablePreview,
  nextIntentId,
  type UxConfirmedCommitBody,
  type UxEffectPreview,
} from '@/lib/ux/ux-effect-confirmation';
import type { UxErrorEnvelope } from '@/lib/ux/ux-contracts';

export type UxConfirmationPhase = 'review' | 'pending' | 'committed' | 'stale' | 'unknown' | 'field_errors' | 'failed';

export type UxEffectCommitter = (body: UxConfirmedCommitBody, idempotencyKey: string) => Promise<unknown>;

function defaultMint(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  throw new Error('crypto.randomUUID is required to mint an intent id');
}

export interface UseEffectConfirmationOptions {
  preview: UxEffectPreview | null;
  onCommit: UxEffectCommitter;
  onCommitted?: (result: unknown) => void;
  /** Told the original reference when the outcome becomes unknown, so the host can keep it. */
  onUnknownOutcome?: (reference: string) => void;
  mintIntentId?: () => string;
}

export function useEffectConfirmation({ preview, onCommit, onCommitted, onUnknownOutcome, mintIntentId = defaultMint }: UseEffectConfirmationOptions) {
  const [phase, setPhase] = useState<UxConfirmationPhase>('review');
  const [literal, setLiteral] = useState('');
  const [envelope, setEnvelope] = useState<UxErrorEnvelope | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const intent = useRef<{ digest: string; intentId: string } | null>(null);
  const digest = preview?.effect_digest ?? null;

  // A new preview (new digest) restarts review: the typed literal and any
  // stale/failed state belonged to the previous details.
  useEffect(() => {
    setLiteral('');
    setEnvelope(null);
    setPhase((p) => (p === 'unknown' || p === 'committed' ? p : 'review'));
  }, [digest]);

  const confirmable = isConfirmablePreview(preview);
  const literalOk = confirmable && exactLiteralMatches(literal, preview.destructive_literal);
  const canConfirm = confirmable && literalOk && (phase === 'review' || phase === 'field_errors' || phase === 'failed');

  const submit = useCallback(async () => {
    if (!canConfirm || !preview) return;
    intent.current = nextIntentId(intent.current, preview.effect_digest, mintIntentId);
    const { intentId } = intent.current;
    setPhase('pending');
    setEnvelope(null);
    try {
      const result = await onCommit(buildConfirmedCommit(preview, intentId), intentId);
      setPhase('committed');
      onCommitted?.(result);
    } catch (error) {
      const outcome = classifyCommitError(error, intentId);
      switch (outcome.kind) {
        case 'STALE':
          setEnvelope(outcome.envelope);
          setPhase('stale');
          break;
        case 'UNKNOWN_OUTCOME':
          setReference(outcome.reference);
          setPhase('unknown');
          if (outcome.reference) onUnknownOutcome?.(outcome.reference);
          break;
        case 'FIELD_ERRORS':
          setEnvelope(outcome.envelope);
          setPhase('field_errors');
          break;
        default:
          setEnvelope('envelope' in outcome ? outcome.envelope : null);
          setPhase('failed');
      }
    }
  }, [canConfirm, mintIntentId, onCommit, onCommitted, onUnknownOutcome, preview]);

  /** After the host refetched the preview for a stale confirmation. */
  const markReviewed = useCallback(() => {
    setLiteral('');
    setEnvelope(null);
    setPhase('review');
  }, []);

  const reset = useCallback(() => {
    setPhase('review');
    setLiteral('');
    setEnvelope(null);
    setReference(null);
    intent.current = null;
  }, []);

  return { phase, literal, setLiteral, literalOk, confirmable, canConfirm, submit, markReviewed, reset, envelope, reference };
}
