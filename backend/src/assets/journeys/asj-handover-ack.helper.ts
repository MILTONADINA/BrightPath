import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  scopeWhere,
  writeJourneyAudit,
  type JourneyScope,
} from './asj-context.helper';

interface HandoverRow {
  id: string;
  reservation_id: string;
  asset_id: string;
  recipient_id: string;
}

/**
 * Acknowledgement effect (FR-003): compare-and-set on the asset's custody
 * version recorded by the reservation, then append the acknowledgement and
 * refresh the `assigned_to` projection. A lost CAS marks the handover
 * CONFLICT and allocates nothing.
 */
export async function applyAcknowledgement(
  prisma: PrismaService,
  scope: JourneyScope,
  handover: HandoverRow,
  intentId: string,
) {
  const where = scopeWhere(scope);
  const outcome = await prisma.$transaction(async (tx) => {
    const reservation = await tx.asset_reservations.findFirst({
      where: { ...where, id: handover.reservation_id, state: 'HANDED_OVER' },
    });
    if (!reservation) return { conflict: true as const };
    const staff = await tx.staff.findFirst({
      where: { ...where, user_id: handover.recipient_id },
      select: { id: true },
    });
    const nextVersion = reservation.base_custody_version + 1;
    const cas = await tx.assets.updateMany({
      where: {
        ...where,
        id: handover.asset_id,
        custody_version: reservation.base_custody_version,
      },
      data: {
        custody_version: nextVersion,
        ...(staff ? { assigned_to: staff.id } : {}),
        updated_at: new Date(),
      },
    });
    if (cas.count !== 1) return { conflict: true as const };
    await tx.asset_reservations.updateMany({
      where: { ...where, id: reservation.id },
      data: {
        state: 'ACKNOWLEDGED',
        state_version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    await tx.asset_handovers.updateMany({
      where: { ...where, id: handover.id, state: 'AWAITING_ACK' },
      data: { state: 'ACKNOWLEDGED', updated_at: new Date() },
    });
    const ack = await tx.asset_handover_acks.create({
      data: {
        ...where,
        handover_id: handover.id,
        acknowledged_by: scope.actorId,
        custody_version: nextVersion,
        intent_id: intentId,
      },
    });
    await writeJourneyAudit(
      tx,
      scope,
      'asset.handover.acknowledged',
      'asset_handover',
      handover.id,
      {
        custody_version: nextVersion,
      },
    );
    return { conflict: false as const, ack };
  });
  if (outcome.conflict) {
    await prisma.$transaction(async (tx) => {
      await tx.asset_handovers.updateMany({
        where: { ...where, id: handover.id, state: 'AWAITING_ACK' },
        data: { state: 'CONFLICT', updated_at: new Date() },
      });
      await writeJourneyAudit(
        tx,
        scope,
        'asset.handover.conflict',
        'asset_handover',
        handover.id,
      );
    });
    throw new DomainException(
      ErrorCode.ASSET_STALE_CUSTODY,
      'Custody changed before acknowledgement; the handover needs reconciliation.',
    );
  }
  return outcome.ack;
}

/** Reconciles an unacknowledged handover past its expiry to EXPIRED. */
export async function expireHandover(
  prisma: PrismaService,
  scope: JourneyScope,
  handover: HandoverRow,
): Promise<void> {
  const where = scopeWhere(scope);
  await prisma.$transaction(async (tx) => {
    await tx.asset_handovers.updateMany({
      where: { ...where, id: handover.id, state: 'AWAITING_ACK' },
      data: { state: 'EXPIRED', updated_at: new Date() },
    });
    await tx.asset_reservations.updateMany({
      where: { ...where, id: handover.reservation_id, state: 'HANDED_OVER' },
      data: {
        state: 'EXPIRED',
        state_version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    await writeJourneyAudit(
      tx,
      scope,
      'asset.handover.expired',
      'asset_handover',
      handover.id,
    );
  });
}
