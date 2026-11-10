import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { SeatQuotaKey } from '../entitlements/quota-counter-key';
import {
  lockSeatLimit,
  nextReservationState,
  type ReservationOutcome,
  seatsInUse,
} from './quota-reservation.helper';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
} from './tenancy-lifecycle-intent.helper';

/**
 * BP-QUOTA-RESERVATION-001 (feature 36 FR-002). A reservation holds seat units
 * under the tenant row lock, so concurrent reservations of the last unit on
 * different instances serialize and exactly one wins. A held reservation is
 * counted until an outcome proof commits it (the effect happened, the live row
 * now counts) or releases it (proof the effect did not happen). An ambiguous
 * external effect keeps the hold.
 */
@Injectable()
export class QuotaReservationService {
  constructor(private readonly prisma: PrismaService) {}

  async reserve(
    tenantId: string,
    key: SeatQuotaKey,
    units: number,
    intentId: string,
  ) {
    if (!Number.isInteger(units) || units < 1) {
      throw new DomainException(ErrorCode.VALIDATION_FIELD_INVALID, 'units must be a positive integer');
    }
    const digest = lifecycleRequestDigest('QUOTA_RESERVE', {
      tenant_id: tenantId,
      counter_key: key,
      units,
    });
    return this.prisma.$transaction(async (tx) => {
      const limit = await lockSeatLimit(tx, tenantId, key);
      const replay = replayOrRefuse(
        await tx.quota_reservations.findUnique({
          where: { tenant_id_intent_id: { tenant_id: tenantId, intent_id: intentId } },
        }),
        digest,
      );
      if (replay) return replay;
      if (limit !== null) {
        const inUse = await seatsInUse(tx, tenantId, key);
        if (inUse + units > limit) {
          throw new DomainException(ErrorCode.QUOTA_EXCEEDED, 'No quota unit is available', {
            counterKey: key,
          });
        }
      }
      return tx.quota_reservations.create({
        data: {
          tenant_id: tenantId,
          counter_key: key,
          units,
          state: 'held',
          intent_id: intentId,
          request_digest: digest,
        },
      });
    });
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
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Reservation not found');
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
