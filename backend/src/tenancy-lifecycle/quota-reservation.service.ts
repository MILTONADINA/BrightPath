import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { SeatQuotaKey } from '../entitlements/quota-counter-key';
import {
  assertPositiveUnits,
  commitHeldSeatsInTransaction,
  holdSeatsInTransaction,
  nextReservationState,
  type ReservationOutcome,
  type SeatDenial,
} from './quota-reservation.helper';

/**
 * BP-QUOTA-RESERVATION-001 (feature 36 FR-002). A reservation holds seat units
 * under the tenant row lock, so concurrent reservations of the last unit on
 * different instances serialize and exactly one wins. A held reservation is
 * counted until an outcome proof commits it (the effect happened, the live row
 * now counts) or releases it (proof the effect did not happen). An ambiguous
 * external effect keeps the hold. The canonical student and staff creation
 * sinks hold and commit through the same code inside their own transaction.
 */
@Injectable()
export class QuotaReservationService {
  constructor(private readonly prisma: PrismaService) {}

  async reserve(
    tenantId: string,
    key: SeatQuotaKey,
    units: number,
    intentId: string,
    deny?: SeatDenial,
  ) {
    assertPositiveUnits(units);
    return this.prisma.$transaction((tx) =>
      holdSeatsInTransaction(tx, tenantId, key, units, intentId, deny),
    );
  }

  /** Hold inside a sink's transaction; the tenant lock lasts until it ends. */
  reserveInTransaction(
    tx: Prisma.TransactionClient,
    tenantId: string,
    key: SeatQuotaKey,
    units: number,
    intentId: string,
    deny?: SeatDenial,
  ) {
    return holdSeatsInTransaction(tx, tenantId, key, units, intentId, deny);
  }

  /** Commit a held reservation in the transaction that INSERTs its row. */
  commitInTransaction(
    tx: Prisma.TransactionClient,
    tenantId: string,
    key: SeatQuotaKey,
    reservationId: string,
    proofRef: string,
    options: { tenantLocked?: boolean } = {},
  ): Promise<void> {
    return commitHeldSeatsInTransaction(
      tx,
      tenantId,
      key,
      reservationId,
      proofRef,
      options,
    );
  }

  /** Apply outcome proof; without proof the reservation stays held. */
  async recordOutcome(
    tenantId: string,
    reservationId: string,
    outcome: ReservationOutcome,
    now = new Date(),
  ) {
    const next = nextReservationState(outcome);
    const row = await this.prisma.quota_reservations.findFirst({
      where: { id: reservationId, tenant_id: tenantId },
    });
    if (!row) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Reservation not found',
      );
    }
    if (next === null) {
      throw new DomainException(
        ErrorCode.QUOTA_RESERVATION_OUTCOME_REQUIRED,
        'The effect outcome is not proven; the reservation stays held',
        { state: row.state },
      );
    }
    if (row.state !== 'held') return row; // replay: the first proof stands
    // Guarded on 'held': a concurrent second proof changes nothing.
    await this.prisma.quota_reservations.updateMany({
      where: { id: reservationId, tenant_id: tenantId, state: 'held' },
      data: {
        state: next,
        outcome_ref: 'proof_ref' in outcome ? outcome.proof_ref : null,
        settled_at: now,
      },
    });
    return this.prisma.quota_reservations.findFirst({
      where: { id: reservationId, tenant_id: tenantId },
    });
  }
}
