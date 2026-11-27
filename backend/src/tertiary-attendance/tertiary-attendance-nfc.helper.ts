import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-012 / US-85.7: a registered, attested NFC reader submits one-use, session-bound
 * card signals. NestJS validates the reader, the card-to-principal mapping, enrolment,
 * scope and replay. Offline batches keep device, sequence and tamper evidence and are
 * reconciled by device sequence, not arrival order. Removed attestation, tamper
 * evidence, a repeated sequence, forged card linkage or same-session challenge reuse
 * commits no mark and keeps attributable rejected or pending evidence. Possession of
 * a card is never attendance: an admissible signal enters review only.
 */
export interface NfcReader {
  readerId: string;
  tenantId: string;
  schoolId: string;
  registered: boolean;
  attested: boolean;
  revoked: boolean;
  /** Highest device sequence already reconciled for this reader. */
  lastSequence: number;
}

export interface NfcCard {
  cardUid: string;
  principalId: string;
  revoked: boolean;
  /** Flagged as lost or shared; signals are quarantined until corrected. */
  shared: boolean;
}

export interface NfcSignal {
  sequence: number;
  cardUid: string;
  claimedPrincipalId: string;
  sessionId: string;
  challengeId: string;
}

export interface NfcBatch {
  readerId: string;
  tenantId: string;
  schoolId: string;
  sessionId: string;
  tamperEvident: boolean;
  signals: readonly NfcSignal[];
}

export interface NfcContext {
  cards: Readonly<Record<string, NfcCard>>;
  enrolledPrincipalIds: readonly string[];
  usedChallengeIds: readonly string[];
}

export type NfcSignalOutcome = 'review' | 'quarantined' | 'rejected';

export interface NfcSignalVerdict {
  sequence: number;
  outcome: NfcSignalOutcome;
  reason: string | null;
  /** Always false: a card signal never commits a mark. */
  commitsMark: false;
  /** Attributable evidence is retained for every outcome. */
  evidenceRetained: true;
}

export interface NfcBatchVerdict {
  code: ErrorCode | null;
  signals: NfcSignalVerdict[];
}

const v = (
  sequence: number,
  outcome: NfcSignalOutcome,
  reason: string | null,
): NfcSignalVerdict => ({
  sequence,
  outcome,
  reason,
  commitsMark: false,
  evidenceRetained: true,
});

function batchLevelReason(
  batch: NfcBatch,
  reader: NfcReader | null | undefined,
): string | null {
  if (!reader || reader.readerId !== batch.readerId || !reader.registered)
    return 'reader_unregistered';
  if (reader.tenantId !== batch.tenantId || reader.schoolId !== batch.schoolId)
    return 'scope_mismatch';
  if (reader.revoked) return 'reader_revoked';
  if (!reader.attested) return 'attestation_removed';
  if (batch.tamperEvident) return 'tamper_evidence';
  return null;
}

function signalReason(
  s: NfcSignal,
  batch: NfcBatch,
  ctx: NfcContext,
  seen: Set<number>,
  used: Set<string>,
): string | null {
  if (seen.has(s.sequence)) return 'sequence_repeated';
  if (s.sessionId !== batch.sessionId) return 'session_mismatch';
  const card = ctx.cards[s.cardUid];
  if (!card || card.principalId !== s.claimedPrincipalId)
    return 'card_linkage_forged';
  if (card.revoked) return 'card_revoked';
  if (card.shared) return 'card_shared';
  if (!ctx.enrolledPrincipalIds.includes(card.principalId))
    return 'not_enrolled';
  if (used.has(s.challengeId)) return 'challenge_reused';
  return null;
}

export function nfcSignalAdmissible(
  batch: NfcBatch,
  reader: NfcReader | null | undefined,
  ctx: NfcContext,
): NfcBatchVerdict {
  const batchReason = batchLevelReason(batch, reader);
  if (batchReason) {
    const outcome: NfcSignalOutcome =
      batchReason === 'reader_unregistered' || batchReason === 'scope_mismatch'
        ? 'rejected'
        : 'quarantined';
    return {
      code: ErrorCode.TERTIARY_ATTENDANCE_NFC_REJECTED,
      signals: batch.signals.map((s) => v(s.sequence, outcome, batchReason)),
    };
  }
  // Reconcile by device sequence, never arrival order.
  const ordered = [...batch.signals].sort((a, b) => a.sequence - b.sequence);
  const seen = new Set<number>();
  const used = new Set(ctx.usedChallengeIds);
  let expected = (reader as NfcReader).lastSequence + 1;
  let gap = false;
  const out: NfcSignalVerdict[] = [];
  for (const s of ordered) {
    if (s.sequence <= (reader as NfcReader).lastSequence) {
      out.push(v(s.sequence, 'quarantined', 'sequence_repeated'));
      continue;
    }
    const reason = signalReason(s, batch, ctx, seen, used);
    if (reason === 'sequence_repeated') {
      out.push(v(s.sequence, 'quarantined', reason));
      continue;
    }
    seen.add(s.sequence);
    if (s.sequence !== expected) gap = true;
    expected = s.sequence + 1;
    if (reason) {
      out.push(
        v(
          s.sequence,
          reason === 'card_linkage_forged' ? 'rejected' : 'quarantined',
          reason,
        ),
      );
      continue;
    }
    used.add(s.challengeId);
    out.push(
      v(
        s.sequence,
        gap ? 'quarantined' : 'review',
        gap ? 'sequence_gap' : null,
      ),
    );
  }
  const clean = out.every((o) => o.outcome === 'review');
  return {
    code: clean ? null : ErrorCode.TERTIARY_ATTENDANCE_NFC_REJECTED,
    signals: out,
  };
}

/** Immediate revoke path for a lost or shared card; prior evidence is retained. */
export function revokeCard(card: NfcCard, reason: 'lost' | 'shared'): NfcCard {
  return { ...card, revoked: true, shared: card.shared || reason === 'shared' };
}
