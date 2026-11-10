import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { SeatQuotaKey } from './quota-counter-key';

/**
 * Outcome proofs that permit releasing a held seat unit. A timeout, a lost
 * response or an unknown provider state is not one of them: an ambiguous
 * effect keeps its unit until one of these is proven (feature-36 FR-002).
 */
const SEAT_RELEASE_PROOFS = ['ROLLED_BACK', 'NOT_EFFECTED'] as const;

/**
 * Hold one seat unit for an intent in the caller's transaction. The caller has
 * already fenced the cap with assertTenantSeatAvailable. The same intent_id
 * replays to the same reservation, and reusing it for another counter is a
 * conflict.
 */
export async function holdSeatUnit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
  intentId: string,
): Promise<{ id: string; replayed: boolean; state: string }> {
  const existing = await tx.quota_reservations.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: { id: true, counter_key: true, state: true },
  });
  if (existing) {
    if (existing.counter_key !== key) {
      throw new DomainException(
        ErrorCode.QUOTA_RESERVATION_CONFLICT,
        'Intent already holds a unit on another counter',
      );
    }
    // A replay returns the stored outcome. A RELEASED or COMMITTED row is never
    // reused for a new hold: a new attempt is a new intent with a new row.
    return { id: existing.id, replayed: true, state: existing.state };
  }
  const created = await tx.quota_reservations.create({
    data: {
      tenant_id: tenantId,
      counter_key: key,
      units: 1,
      state: 'HELD',
      intent_id: intentId,
    },
    select: { id: true },
  });
  return { id: created.id, replayed: false, state: 'HELD' };
}

/** Compare-and-set HELD to COMMITTED, naming the created row as the outcome. */
export async function commitSeatUnit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  reservationId: string,
  outcomeRef: string,
): Promise<void> {
  const { count } = await tx.quota_reservations.updateMany({
    where: { id: reservationId, tenant_id: tenantId, state: 'HELD' },
    data: { state: 'COMMITTED', outcome_ref: outcomeRef },
  });
  if (count !== 1) {
    throw new DomainException(
      ErrorCode.QUOTA_RESERVATION_CONFLICT,
      'Seat reservation is not held',
    );
  }
}

/**
 * Release a HELD unit only with a proof that its effect did not take place.
 * Without one the unit stays HELD and keeps counting against the cap.
 */
export async function releaseSeatUnit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  reservationId: string,
  proof: string,
): Promise<void> {
  if (!(SEAT_RELEASE_PROOFS as readonly string[]).includes(proof)) {
    throw new DomainException(
      ErrorCode.QUOTA_RESERVATION_OUTCOME_REQUIRED,
      'Seat reservation can be released only with an outcome proof',
    );
  }
  const { count } = await tx.quota_reservations.updateMany({
    where: { id: reservationId, tenant_id: tenantId, state: 'HELD' },
    data: { state: 'RELEASED', release_proof: proof },
  });
  if (count !== 1) {
    throw new DomainException(
      ErrorCode.QUOTA_RESERVATION_CONFLICT,
      'Seat reservation is not held',
    );
  }
}

/**
 * Units still held for a seat counter; these count against the cap. A caller
 * admitting its own unit passes that reservation id so it is not counted twice.
 */
export async function countHeldSeatUnits(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
  excludeReservationId?: string,
): Promise<number> {
  return tx.quota_reservations.count({
    where: {
      tenant_id: tenantId,
      counter_key: key,
      state: 'HELD',
      ...(excludeReservationId ? { id: { not: excludeReservationId } } : {}),
    },
  });
}
