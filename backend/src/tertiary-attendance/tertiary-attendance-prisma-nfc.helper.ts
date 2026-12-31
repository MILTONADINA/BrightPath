import { Prisma, type PrismaClient } from '@prisma/client';
import { auditTertiary } from '../attendance/tertiary-attendance-decisions.helper';
import type {
  TertiaryAttendanceBatchProvenance,
  TertiaryAttendanceScope,
} from './tertiary-attendance-store.port';
import type {
  NfcCardRevocationWrite,
  NfcReconciliationWrite,
} from './tertiary-attendance-evidence-flow.helper';
import {
  nfcSignalAdmissible,
  type NfcBatch,
  type NfcCard,
} from './tertiary-attendance-nfc.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AttendanceNamedApprovers,
  CARD_REVOCATION_APPROVER_FAMILY,
  RefusingAttendanceApprovers,
} from './tertiary-attendance-policy.helper';
import { notAssignedLecturer } from './tertiary-attendance-lecturer.helper';
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import {
  attendanceTransaction,
  findReceipt,
  isAssignedLecturer,
  lockSession,
  receiptId,
  rosterMembers,
  writeReceipt,
  type AttendanceTx,
} from './tertiary-attendance-prisma-access.helper';
import { tapRows } from './tertiary-attendance-prisma-nfc-taps.helper';
import { PrismaTertiaryAttendanceRoster } from './tertiary-attendance-prisma-roster.helper';
import { conflict, notFound } from './tertiary-attendance-prisma-values.helper';

/**
 * FR-012: the current lecturer of the named session, for a card whose holder is
 * on its roster, or a school-named approver. Admission alone never authorises,
 * and the holder never approves the revocation of their own card.
 */
async function assertMayRevoke(
  tx: AttendanceTx,
  scope: TertiaryAttendanceScope,
  approvers: AttendanceNamedApprovers,
  holderId: string,
  { sessionId, revokedBy }: NfcCardRevocationWrite,
): Promise<void> {
  if (
    sessionId !== null &&
    (await isAssignedLecturer(tx, scope, sessionId, revokedBy)) &&
    (await rosterMembers(tx, scope, sessionId)).some(
      (m) => m.profile_id === holderId,
    )
  )
    return;
  if (
    holderId !== revokedBy &&
    (await approvers.isNamedApprover(
      scope.organizationId,
      CARD_REVOCATION_APPROVER_FAMILY,
      revokedBy,
      tx,
    ))
  )
    return;
  throw new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_CAPABILITY_REQUIRED,
    'Only the lecturer of the session or a named approver may revoke a card',
    {
      action: 'invite_and_name_approver',
      family: CARD_REVOCATION_APPROVER_FAMILY,
      organizationId: scope.organizationId,
    },
  );
}

/** Reader batches and card revocation. A tap never records presence. */
export class PrismaTertiaryAttendanceNfc {
  constructor(
    private readonly db: PrismaClient,
    private readonly approvers: AttendanceNamedApprovers = new RefusingAttendanceApprovers(),
  ) {}

  async appendNfcBatch(
    scope: TertiaryAttendanceScope,
    readerId: string,
    batch: NfcBatch,
    provenance: TertiaryAttendanceBatchProvenance,
  ): Promise<{ batchId: string }> {
    if (
      batch.readerId !== readerId ||
      batch.tenantId !== scope.tenantId ||
      batch.schoolId !== scope.organizationId
    )
      notFound();
    return attendanceTransaction(this.db, async (tx) => {
      // The reader lock orders its batches and guards the sequence high-water.
      const readers = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM public.attendance_nfc_readers
        WHERE tenant_id = ${scope.tenantId}::uuid
          AND organization_id = ${scope.organizationId}::uuid
          AND id = ${readerId}::uuid FOR UPDATE`);
      if (readers.length !== 1) notFound();
      await lockSession(tx, scope, batch.sessionId);
      const by = provenance.submittedBy;
      if (!(await isAssignedLecturer(tx, scope, batch.sessionId, by, true)))
        throw notAssignedLecturer();
      const op = {
        operation: 'nfc.batch',
        resourceId: readerId,
        actorId: provenance.submittedBy,
        intentId: provenance.intentId,
        idempotencyKey: provenance.idempotencyKey,
        content: batch,
      };
      const prior = await findReceipt(tx, scope, op);
      if (prior.status === 'different') conflict();
      if (prior.status === 'replay')
        return { batchId: receiptId(prior.result) };
      const reader = await tx.attendance_nfc_readers.findFirst({
        where: { ...scopeWhere(scope), id: readerId },
      });
      if (!reader) notFound();
      const context = await new PrismaTertiaryAttendanceRoster(tx).nfcContext(
        scope,
        batch.sessionId,
        batch.signals.map((s) => s.cardUid),
      );
      if (!context) notFound();
      // Recomputed under the lock: a verdict from the caller is not trusted.
      const verdict = nfcSignalAdmissible(
        batch,
        {
          readerId,
          tenantId: reader.tenant_id,
          schoolId: reader.organization_id,
          registered: reader.registered,
          attested: reader.attested,
          revoked: reader.revoked,
          lastSequence: reader.last_sequence,
        },
        context,
      );
      const row = await tx.attendance_nfc_batches.create({
        data: {
          ...scopeWhere(scope),
          reader_id: readerId,
          session_id: batch.sessionId,
          intent_id: provenance.intentId,
          submitted_by: provenance.submittedBy,
          tamper_evident: batch.tamperEvident,
          verdict_code: verdict.code,
        },
      });
      await tx.attendance_nfc_batch_taps.createMany({
        data: tapRows(batch, verdict).map((tap) => ({
          ...scopeWhere(scope),
          batch_id: row.id,
          ...tap,
        })),
      });
      const accepted = verdict.signals
        .filter((s) => s.outcome === 'review')
        .map((s) => s.sequence);
      const highest = Math.max(reader.last_sequence, ...accepted);
      await tx.attendance_nfc_readers.updateMany({
        where: {
          ...scopeWhere(scope),
          id: readerId,
          last_sequence: { lt: highest },
        },
        data: { last_sequence: highest },
      });
      await auditTertiary(
        tx,
        { ...scope, userId: provenance.submittedBy },
        'tertiary_attendance.nfc.batch_retained',
        'attendance_nfc_batches',
        row.id,
        { batch_id: row.id, reader_id: readerId },
      );
      await writeReceipt(tx, scope, op, { resultId: row.id });
      return { batchId: row.id };
    });
  }

  appendNfcReconciliation(
    scope: TertiaryAttendanceScope,
    readerId: string,
    write: NfcReconciliationWrite,
  ): Promise<{ batchId: string }> {
    return this.appendNfcBatch(scope, readerId, write.batch, write);
  }

  async revokeNfcCard(
    scope: TertiaryAttendanceScope,
    cardId: string,
    write: NfcCardRevocationWrite,
  ): Promise<NfcCard> {
    return attendanceTransaction(this.db, async (tx) => {
      const cards = await tx.$queryRaw<
        { id: string; principal_id: string }[]
      >(Prisma.sql`
        SELECT id, principal_id FROM public.attendance_nfc_cards
        WHERE tenant_id = ${scope.tenantId}::uuid
          AND organization_id = ${scope.organizationId}::uuid
          AND id = ${cardId}::uuid FOR UPDATE`);
      if (cards.length !== 1) notFound();
      // Checked before the receipt, so a replay needs current authority too.
      await assertMayRevoke(
        tx,
        scope,
        this.approvers,
        cards[0].principal_id,
        write,
      );
      const op = {
        operation: 'nfc.card.revoke',
        resourceId: cardId,
        actorId: write.revokedBy,
        intentId: write.intentId,
        idempotencyKey: write.idempotencyKey,
        content: { reason: write.reason, sessionId: write.sessionId },
      };
      const prior = await findReceipt(tx, scope, op);
      if (prior.status === 'different') conflict();
      if (prior.status === 'none') {
        await tx.attendance_nfc_cards.updateMany({
          where: { ...scopeWhere(scope), id: cardId },
          data: {
            revoked: true,
            ...(write.reason === 'shared' ? { shared: true } : {}),
          },
        });
        await auditTertiary(
          tx,
          { ...scope, userId: write.revokedBy },
          'tertiary_attendance.nfc.card_revoked',
          'attendance_nfc_cards',
          cardId,
          { card_id: cardId, reason: write.reason },
        );
        await writeReceipt(tx, scope, op, { resultId: cardId });
      }
      const card = await tx.attendance_nfc_cards.findFirst({
        where: { ...scopeWhere(scope), id: cardId },
      });
      if (!card) notFound();
      return {
        cardUid: card.card_uid,
        principalId: card.principal_id,
        revoked: card.revoked,
        shared: card.shared,
      };
    });
  }
}
