import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { recordAdmissionFact } from './admissions-fact.helper';
import { ReserveCapacityDto } from './dto/reserve-capacity.dto';

export interface ReservationView {
  id: string;
  offer_id: string;
  application_id: string;
  programme_id: string;
  period_id: string;
  capacity_version_id: string;
  slot_no: number;
  state: string;
  expires_at: Date;
  intent_id: string;
  created_at: Date;
}

export interface StoredReservation extends ReservationView {
  organization_id: string;
}

export function toReservationView(row: StoredReservation): ReservationView {
  return {
    id: row.id,
    offer_id: row.offer_id,
    application_id: row.application_id,
    programme_id: row.programme_id,
    period_id: row.period_id,
    capacity_version_id: row.capacity_version_id,
    slot_no: row.slot_no,
    state: row.state,
    expires_at: row.expires_at,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

export function offerNotFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Offer not found.');
}

export function capacityExhausted(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_CAPACITY_EXHAUSTED,
    'No admission place is left for this programme and period.',
  );
}

/** A replay returns the original reservation only for the same offer, school and place. */
export function reservationReplayOrConflict(
  row: StoredReservation,
  offerId: string,
  dto: ReserveCapacityDto,
): ReservationView {
  const same =
    row.offer_id === offerId &&
    row.organization_id === dto.organization_id &&
    row.programme_id === dto.programme_id &&
    row.period_id === dto.period_id;
  if (!same) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different reservation.',
    );
  }
  return toReservationView(row);
}

/** The lowest slot in 1..capacity that no active reservation holds, or null. */
export function lowestFreeSlot(
  held: readonly number[],
  capacity: number,
): number | null {
  const taken = new Set(held);
  for (let slot = 1; slot <= capacity; slot += 1) {
    if (!taken.has(slot)) return slot;
  }
  return null;
}

/**
 * Leave RESERVED exactly once. The compare-and-set on state = RESERVED means a
 * repeated release (lost response, expiry racing a supersession) changes nothing
 * and audits nothing, so capacity is released once. Runs inside the caller's
 * transaction, with the audit row, so an offer never changes state while its
 * place stays held.
 */
export async function releaseOfferReservation(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  scope: {
    tenantId: string;
    organizationId: string;
    offerId: string;
    actorId: string | null;
  },
  state: 'RELEASED' | 'EXPIRED',
  now: Date,
): Promise<boolean> {
  const held = await tx.admission_capacity_reservations.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      offer_id: scope.offerId,
      state: 'RESERVED',
    },
    select: { id: true },
  });
  if (!held) return false;
  const moved = await tx.admission_capacity_reservations.updateMany({
    where: { id: held.id, tenant_id: scope.tenantId, state: 'RESERVED' },
    data: { state, released_at: now },
  });
  if (moved.count !== 1) return false;
  await recordAdmissionFact(
    tx,
    audit,
    {
      tenantId: scope.tenantId,
      userId: scope.actorId,
      action: 'UPDATE',
      resourceType: 'AdmissionCapacityReservation',
      resourceId: held.id,
      schoolId: scope.organizationId,
      changes: { state },
    },
    `ADMISSION_CAPACITY_${state}`,
  );
  return true;
}
