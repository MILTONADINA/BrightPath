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
import { scopeWhere } from './tertiary-attendance-prisma-batches.helper';
import {
  attendanceTransaction,
  findReceipt,
  lockSession,
  receiptText,
  writeReceipt,
} from './tertiary-attendance-prisma-access.helper';
import { PrismaTertiaryAttendanceRoster } from './tertiary-attendance-prisma-roster.helper';
import {
  conflict,
  json,
  notFound,
} from './tertiary-attendance-prisma-values.helper';

/** Reader batches and card revocation. A tap never records presence. */
export class PrismaTertiaryAttendanceNfc {
  constructor(private readonly db: PrismaClient) {}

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
        return { batchId: receiptText(prior.result, 'batchId') };
      const reader = await tx.attendance_nfc_readers.findFirst({
        where: { ...scopeWhere(scope), id: readerId },
      });
      if (!reader) notFound();
      const context = await new PrismaTertiaryAttendanceRoster(tx).nfcContext(
        scope,
        batch.sessionId,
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
          batch_data: json({
            submittedBy: provenance.submittedBy,
            batch,
            verdict,
          }),
        },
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
      await writeReceipt(tx, scope, op, { batchId: row.id });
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
      const cards = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
        SELECT id FROM public.attendance_nfc_cards
        WHERE tenant_id = ${scope.tenantId}::uuid
          AND organization_id = ${scope.organizationId}::uuid
          AND id = ${cardId}::uuid FOR UPDATE`);
      if (cards.length !== 1) notFound();
      const op = {
        operation: 'nfc.card.revoke',
        resourceId: cardId,
        actorId: write.revokedBy,
        intentId: write.intentId,
        idempotencyKey: write.idempotencyKey,
        content: { reason: write.reason },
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
        await writeReceipt(tx, scope, op, { cardId });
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
