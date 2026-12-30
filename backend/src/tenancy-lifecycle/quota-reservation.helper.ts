import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  QuotaCounterKey,
  type SeatQuotaKey,
} from '../entitlements/quota-counter-key';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
} from './tenancy-lifecycle-intent.helper';

/**
 * Lock the tenant cap row for the caller's transaction and return the seat
 * limit. NULL means no cap is configured (by design, reconciliation 10); 0
 * denies everything. A missing tenant is a 404, never a widened cap.
 */
export async function lockSeatLimit(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
): Promise<number | null> {
  const rows = await tx.$queryRaw<
    Array<{ max_students: number | null; max_staff: number | null }>
  >(Prisma.sql`
    SELECT max_students, max_staff
    FROM public.tenants
    WHERE id = ${tenantId}::uuid
    FOR UPDATE
  `);
  const tenant = rows[0];
  if (!tenant) {
    throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
  }
  return key === QuotaCounterKey.MAX_STUDENTS
    ? tenant.max_students
    : tenant.max_staff;
}

/** Live seats plus every unit still held by a reservation awaiting outcome proof. */
export async function seatsInUse(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
): Promise<number> {
  const live =
    key === QuotaCounterKey.MAX_STUDENTS
      ? await tx.students.count({
          where: { tenant_id: tenantId, deleted_at: null },
        })
      : await tx.staff.count({
          where: { tenant_id: tenantId, deleted_at: null },
        });
  const held = await tx.quota_reservations.aggregate({
    where: { tenant_id: tenantId, counter_key: key, state: 'held' },
    _sum: { units: true },
  });
  return live + (held._sum.units ?? 0);
}

export type ReservationOutcome =
  | { kind: 'effected'; proof_ref: string }
  | { kind: 'not_effected'; proof_ref: string }
  | { kind: 'indeterminate' };

/** Next state for a held reservation; an ambiguous outcome keeps the hold. */
export function nextReservationState(
  outcome: ReservationOutcome,
): 'committed' | 'released' | null {
  if (outcome.kind === 'effected') return 'committed';
  if (outcome.kind === 'not_effected') return 'released';
  return null;
}

/** A seat-limit denial factory, so each sink keeps its own typed error code. */
export type SeatDenial = (context: { limit: number; inUse: number }) => Error;

export function assertPositiveUnits(units: number): void {
  if (!Number.isInteger(units) || units < 1) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'units must be a positive integer',
    );
  }
}

/**
 * Hold seat units inside the caller's transaction, fenced by the tenant row
 * lock (FR-002). The lock is held until the caller's transaction ends, so the
 * INSERT that follows in the same transaction cannot be oversubscribed by a
 * concurrent sink on another instance. Live rows and every held reservation
 * count against the cap. A stored row for the same intent is a replay.
 */
export async function holdSeatsInTransaction(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
  units: number,
  intentId: string,
  deny?: SeatDenial,
) {
  assertPositiveUnits(units);
  const digest = lifecycleRequestDigest('QUOTA_RESERVE', {
    tenant_id: tenantId,
    counter_key: key,
    units,
  });
  const limit = await lockSeatLimit(tx, tenantId, key);
  const replay = replayOrRefuse(
    await tx.quota_reservations.findUnique({
      where: {
        tenant_id_intent_id: { tenant_id: tenantId, intent_id: intentId },
      },
    }),
    digest,
  );
  if (replay) return replay;
  if (limit !== null) {
    const inUse = await seatsInUse(tx, tenantId, key);
    if (inUse + units > limit) {
      throw deny
        ? deny({ limit, inUse })
        : new DomainException(
            ErrorCode.QUOTA_EXCEEDED,
            'No quota unit is available',
            {
              counterKey: key,
            },
          );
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
}

/**
 * Commit a held reservation in the same transaction as the INSERT it fenced:
 * the live row starts counting exactly when the hold stops, so no reader sees
 * the seat twice or not at all. Takes the tenant row lock unless the caller's
 * transaction already holds it. A reservation that is no longer held (already
 * settled, wrong tenant or counter) refuses the INSERT.
 */
export async function commitHeldSeatsInTransaction(
  tx: Prisma.TransactionClient,
  tenantId: string,
  key: SeatQuotaKey,
  reservationId: string,
  proofRef: string,
  options: { tenantLocked?: boolean; now?: Date } = {},
): Promise<void> {
  if (!options.tenantLocked) await lockSeatLimit(tx, tenantId, key);
  const result = await tx.quota_reservations.updateMany({
    where: {
      id: reservationId,
      tenant_id: tenantId,
      counter_key: key,
      state: 'held',
    },
    data: {
      state: 'committed',
      outcome_ref: proofRef,
      settled_at: options.now ?? new Date(),
    },
  });
  if (result.count !== 1) {
    throw new DomainException(
      ErrorCode.LIFECYCLE_INTENT_CONFLICT,
      'The seat reservation is no longer held',
      { counterKey: key },
    );
  }
}
