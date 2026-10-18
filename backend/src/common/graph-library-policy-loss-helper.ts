/**
 * BPA-LIBRARY D2 — loss recording, review and custody planning.
 *
 * Pure decisions only: no I/O, no clock, no tenant, secret or provider value.
 * Re-exported unchanged by ./graph-library-policy-helper, which documents the
 * boundary as a whole.
 */
import type { LibraryCustodyState } from './graph-library-policy-contract-helper';

// ---------------------------------------------------------------------------
// Losses: an explicit human fact, reviewed by someone else, corrected by append.
// ---------------------------------------------------------------------------

export type LibraryLossKind = 'LOST' | 'DAMAGED';

export type LossRecordPlan =
  | {
      ok: true;
      kind: LibraryLossKind;
      balanceEffect: 'NONE';
      obligationCreated: false;
    }
  | { ok: false; reason: 'AUTOMATIC_LOSS_FORBIDDEN' };

export function planLossRecord(input: {
  trigger: 'HUMAN_OPERATION' | 'DUE_DATE_PASSED' | 'MISSING_RETURN' | 'JOB';
  kind: LibraryLossKind;
}): LossRecordPlan {
  if (input.trigger !== 'HUMAN_OPERATION') {
    return { ok: false, reason: 'AUTOMATIC_LOSS_FORBIDDEN' };
  }
  return {
    ok: true,
    kind: input.kind,
    balanceEffect: 'NONE',
    obligationCreated: false,
  };
}

export type LossReviewPlan =
  | {
      ok: true;
      nextVersion: number;
      supersedesVersion: number;
      kind: LibraryLossKind;
      priorEvidenceRetained: Readonly<Record<string, unknown>>;
    }
  | { ok: false; reason: 'REVIEWER_CONFLICT' | 'CORRECTION_REQUIRED' };

export function planLossReview(input: {
  prior: {
    version: number;
    kind: LibraryLossKind;
    recordedBy: string;
    custodyEvidence: Readonly<Record<string, unknown>>;
  };
  reviewer: string;
  decision: 'CONFIRM' | 'CORRECT';
  correctedKind?: LibraryLossKind;
}): LossReviewPlan {
  if (input.reviewer === input.prior.recordedBy) {
    return { ok: false, reason: 'REVIEWER_CONFLICT' };
  }
  if (input.decision === 'CORRECT' && !input.correctedKind) {
    return { ok: false, reason: 'CORRECTION_REQUIRED' };
  }
  return {
    ok: true,
    nextVersion: input.prior.version + 1,
    supersedesVersion: input.prior.version,
    kind:
      input.decision === 'CORRECT'
        ? (input.correctedKind as LibraryLossKind)
        : input.prior.kind,
    priorEvidenceRetained: input.prior.custodyEvidence,
  };
}

export type LossCustodyPlan =
  | { action: 'NONE' }
  | { action: 'RESTORE'; event: 'CORRECTION'; from: 'LOST'; to: 'AVAILABLE' }
  | { action: 'MARK_LOST'; event: 'LOSS'; from: ('AVAILABLE' | 'ON_LOAN')[] }
  | { action: 'REFUSE'; reason: 'COPY_NOT_LOSSABLE' };

/**
 * What a loss review does to custody (FR-018): custody follows the corrected fact.
 *  - LOST corrected to DAMAGED: the copy was not lost. With no open loan it goes
 *    LOST -> AVAILABLE (a mistaken report on a shelf copy is not a dead end); with
 *    an open loan nothing moves here, the borrower's return releases it (RETURN
 *    already permits LOST -> AVAILABLE).
 *  - DAMAGED corrected to LOST: the copy is marked lost by the same transition a
 *    first report uses (AVAILABLE or ON_LOAN only); a reserved, retired or
 *    already-moved copy refuses, exactly as recording a loss would.
 *  - A confirmation, or a correction to the same kind, changes nothing.
 * The review never creates a fine or an obligation (FR-009).
 */
export function planLossCustody(input: {
  priorKind: LibraryLossKind;
  newKind: LibraryLossKind;
  copyState: LibraryCustodyState;
  hasOpenLoan: boolean;
}): LossCustodyPlan {
  if (input.priorKind === input.newKind) return { action: 'NONE' };
  if (input.newKind === 'DAMAGED') {
    return input.copyState === 'LOST' && !input.hasOpenLoan
      ? {
          action: 'RESTORE',
          event: 'CORRECTION',
          from: 'LOST',
          to: 'AVAILABLE',
        }
      : { action: 'NONE' };
  }
  if (input.copyState === 'LOST') return { action: 'NONE' };
  return input.copyState === 'AVAILABLE' || input.copyState === 'ON_LOAN'
    ? { action: 'MARK_LOST', event: 'LOSS', from: ['AVAILABLE', 'ON_LOAN'] }
    : { action: 'REFUSE', reason: 'COPY_NOT_LOSSABLE' };
}
