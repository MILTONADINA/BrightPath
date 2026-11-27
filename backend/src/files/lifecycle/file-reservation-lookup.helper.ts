import type { file_objects, file_reservations } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { FileCaller } from './file-authority.helper';
import { FileObjectStates } from './file-object-state';
import { resolvePurposePolicy } from './file-reservation-intake.helper';

export type OwnedReservation = file_reservations & {
  file_objects: file_objects;
};

/** Opaque refs are base64url of 32 random bytes; anything else is unknown. */
const REF_SHAPE = /^[A-Za-z0-9_-]{43}$/;

/**
 * Load a reservation the CALLER owns, in the caller's tenant. A ref that does
 * not exist, belongs to another caller or another tenant all answer the same
 * not-found, so the ref reveals nothing (no existence leak).
 */
export async function loadOwnedReservation(
  prisma: PrismaService,
  ref: string,
  caller: FileCaller,
): Promise<OwnedReservation> {
  const reservation = REF_SHAPE.test(ref)
    ? await prisma.file_reservations.findFirst({
        where: { ref, tenant_id: caller.tenantId, caller: caller.userId },
        include: { file_objects: true },
      })
    : null;
  if (
    !reservation ||
    reservation.file_objects.tenant_id !== caller.tenantId ||
    reservation.file_objects.organization_id !== reservation.organization_id
  ) {
    throw new DomainException(
      ErrorCode.FILE_NOT_FOUND,
      'No such file reservation.',
    );
  }
  return reservation;
}

/**
 * An open reservation is RESERVED and unexpired. Expired or revoked
 * (REJECTED/EXPIRED by an operator or cleanup) refuses with one typed code.
 */
export function assertReservationOpen(
  reservation: OwnedReservation,
  now: Date,
): void {
  if (
    reservation.file_objects.state !== FileObjectStates.RESERVED ||
    reservation.expires_at.getTime() <= now.getTime()
  ) {
    throw new DomainException(
      ErrorCode.FILE_RESERVATION_INVALID,
      'This reservation has expired or was revoked. Reserve again.',
    );
  }
}

/** The purpose policy must still admit the reserved contract. */
export function assertPurposeStillAdmits(reservation: OwnedReservation): void {
  const object = reservation.file_objects;
  resolvePurposePolicy({
    purpose: object.purpose,
    expected_bytes: Number(object.bytes),
    content_type: object.content_type,
  });
}

/**
 * FR-007 offset CAS: the acknowledged offset only moves forward and only
 * while the reservation is still open; a concurrent change or a stale offset
 * loses with a typed conflict instead of widening access.
 */
export async function advanceAcknowledgedOffset(
  prisma: PrismaService,
  reservation: OwnedReservation,
  caller: FileCaller,
  offset: bigint,
  now: Date,
): Promise<void> {
  if (offset > reservation.file_objects.bytes) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'offset exceeds the reserved byte length',
    );
  }
  const moved = await prisma.file_reservations.updateMany({
    where: {
      ref: reservation.ref,
      tenant_id: caller.tenantId,
      organization_id: reservation.organization_id,
      caller: caller.userId,
      expires_at: { gt: now },
      acknowledged_offset: { lte: offset },
      file_objects: {
        state: FileObjectStates.RESERVED,
        tenant_id: caller.tenantId,
        organization_id: reservation.organization_id,
      },
    },
    data: { acknowledged_offset: offset },
  });
  if (moved.count !== 1) {
    throw new DomainException(
      ErrorCode.FILE_STATE_CONFLICT,
      'The reservation changed concurrently. Reconcile and retry.',
    );
  }
}
