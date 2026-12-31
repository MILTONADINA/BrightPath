import type { PrismaClient } from '@prisma/client';
import {
  TERTIARY_NFC_SESSION_BATCH_CEILING,
  wholeOrRefuse,
} from './tertiary-attendance-ceiling.helper';
import type {
  NfcBatch,
  NfcBatchVerdict,
} from './tertiary-attendance-nfc.helper';
import type { TertiaryAttendanceScope } from './tertiary-attendance-store.port';
import { TERTIARY_ATTENDANCE_NFC_BATCH_MAX } from './dto/evidence-nfc.dto';
import { conflict } from './tertiary-attendance-prisma-values.helper';

/**
 * One row per tap, in the order the reader sent them. The verdict lists the
 * same taps ordered by sequence (or unchanged for a batch-level refusal), so
 * both are read in sequence order, ties in the order received, to pair them.
 */
export function tapRows(batch: NfcBatch, verdict: NfcBatchVerdict) {
  const verdicts = [...verdict.signals].sort((a, b) => a.sequence - b.sequence);
  const ordered = batch.signals
    .map((signal, position) => ({ signal, position }))
    .sort((a, b) => a.signal.sequence - b.signal.sequence);
  return ordered
    .map(({ signal, position }, index) => {
      const judged = verdicts[index];
      if (!judged || judged.sequence !== signal.sequence) conflict();
      return {
        tap_position: position,
        sequence: signal.sequence,
        card_uid: signal.cardUid,
        claimed_principal_id: signal.claimedPrincipalId,
        claimed_session_id: signal.sessionId,
        challenge_id: signal.challengeId,
        outcome: judged.outcome,
        reason: judged.reason,
      };
    })
    .sort((a, b) => a.tap_position - b.tap_position);
}

const TAP_CEILING =
  TERTIARY_NFC_SESSION_BATCH_CEILING * TERTIARY_ATTENDANCE_NFC_BATCH_MAX;

/** Challenges whose signal reached review; rejected taps stay reusable. */
export async function usedChallenges(
  db: Pick<PrismaClient, 'attendance_nfc_batch_taps'>,
  scope: TertiaryAttendanceScope,
  batchIds: readonly string[],
): Promise<string[]> {
  if (batchIds.length === 0) return [];
  const taps = wholeOrRefuse(
    await db.attendance_nfc_batch_taps.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        batch_id: { in: [...batchIds] },
      },
      orderBy: [{ batch_id: 'asc' }, { tap_position: 'asc' }],
      take: TAP_CEILING + 1,
    }),
    TAP_CEILING,
  );
  const accepted = new Set(
    taps
      .filter((t) => t.outcome === 'review')
      .map((t) => `${t.batch_id}:${t.sequence}`),
  );
  return taps
    .filter((t) => accepted.has(`${t.batch_id}:${t.sequence}`))
    .map((t) => t.challenge_id);
}
