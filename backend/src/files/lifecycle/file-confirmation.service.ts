import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { DURABLE_PROCESS_FILES_INTAKE_OPERATIONS as CAP } from '../../common/capabilities/durable-process-files-intake.capabilities';
import type {
  DurableProcessConfirmFileDto,
  DurableProcessConfirmFileResponseDto,
} from '../dto/durable-process-file-confirm.dto';
import { assertFileOperationAdmitted } from './file-lifecycle-admission';
import { FILE_LIFECYCLE_OPERATIONS as OPS } from './file-lifecycle-policy';
import { assertFileAuthority, FileCaller } from './file-authority.helper';
import { FILE_OBJECT_STORE, FileObjectStore } from './file-object-store';
import { FileObjectStates } from './file-object-state';
import { matchesFileSignature } from './file-signature.helper';
import {
  assertReservationOpen,
  assertPurposeStillAdmits,
  loadOwnedReservation,
  OwnedReservation,
} from './file-reservation-lookup.helper';

function digestConflict(message: string): never {
  throw new DomainException(ErrorCode.FILE_DIGEST_CONFLICT, message);
}

/**
 * FR-009: confirm stored bytes into QUARANTINE only. Every path ends in one
 * QUARANTINED object or a refusal: never USABLE, never attached, never a
 * scan. A lost, duplicate or concurrent confirmation replays the same object.
 */
@Injectable()
export class FileConfirmationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStore,
  ) {}

  async confirm(
    ref: string,
    dto: DurableProcessConfirmFileDto,
    caller: FileCaller,
  ): Promise<DurableProcessConfirmFileResponseDto> {
    assertFileOperationAdmitted(OPS.CONFIRM);
    const reservation = await loadOwnedReservation(this.prisma, ref, caller);
    await assertFileAuthority(
      this.prisma,
      caller,
      reservation.organization_id,
      CAP.FILE_CONFIRM,
    );
    const object = reservation.file_objects;
    this.assertClaimedContract(object, dto);

    if (object.state === FileObjectStates.QUARANTINED) {
      return this.quarantined(object.id, true);
    }
    assertReservationOpen(reservation, new Date());
    assertPurposeStillAdmits(reservation);
    await this.verifyStoredBytes(reservation);

    // CAS RESERVED -> QUARANTINED, still inside the reservation lifetime.
    const now = new Date();
    const moved = await this.prisma.file_objects.updateMany({
      where: {
        id: object.id,
        tenant_id: caller.tenantId,
        organization_id: reservation.organization_id,
        state: FileObjectStates.RESERVED,
        file_reservations: {
          some: { ref: reservation.ref, expires_at: { gt: now } },
        },
      },
      data: { state: FileObjectStates.QUARANTINED, updated_at: now },
    });
    if (moved.count === 1) return this.quarantined(object.id, false);

    // Lost the race: a concurrent confirmation of the same reservation wins
    // and this call replays it; anything else (expiry, revocation) refuses.
    const current = await this.prisma.file_objects.findFirst({
      where: {
        id: object.id,
        tenant_id: caller.tenantId,
        organization_id: reservation.organization_id,
      },
      select: { state: true },
    });
    if (current?.state === FileObjectStates.QUARANTINED) {
      return this.quarantined(object.id, true);
    }
    throw new DomainException(
      ErrorCode.FILE_RESERVATION_INVALID,
      'This reservation has expired or was revoked. Reserve again.',
    );
  }

  /** The client's claimed bytes/checksum must equal the reserved contract. */
  private assertClaimedContract(
    object: OwnedReservation['file_objects'],
    dto: DurableProcessConfirmFileDto,
  ): void {
    if (
      object.bytes !== BigInt(dto.bytes) ||
      object.checksum !== dto.checksum
    ) {
      digestConflict('The confirmed bytes do not match the reservation.');
    }
    if (
      object.state !== FileObjectStates.RESERVED &&
      object.state !== FileObjectStates.QUARANTINED
    ) {
      throw new DomainException(
        ErrorCode.FILE_RESERVATION_INVALID,
        'This reservation can no longer be confirmed.',
      );
    }
  }

  /** Exact object, byte length, SHA-256 and magic-byte signature. */
  private async verifyStoredBytes(
    reservation: OwnedReservation,
  ): Promise<void> {
    const object = reservation.file_objects;
    const expected = Number(object.bytes);
    const stored = await this.store.inspect(object.server_path, expected);
    if (!stored) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        'No bytes were received for this reservation. Reacquire and transfer.',
      );
    }
    if (stored.bytes !== expected) {
      digestConflict('The stored byte length does not match the reservation.');
    }
    if (stored.sha256 !== object.checksum) {
      digestConflict('The stored checksum does not match the reservation.');
    }
    if (!matchesFileSignature(object.content_type, stored.head)) {
      digestConflict(
        'The stored bytes do not match the reserved content type.',
      );
    }
    // INV-STORAGE-010: the capability outlives the reservation, so the bytes
    // must have been written inside the reservation window (unknown refuses).
    const created = stored.created_at?.getTime();
    if (
      created === undefined ||
      created < reservation.created_at.getTime() ||
      created > reservation.expires_at.getTime()
    ) {
      throw new DomainException(
        ErrorCode.FILE_RESERVATION_INVALID,
        'This reservation has expired or was revoked. Reserve again.',
      );
    }
  }

  private quarantined(
    fileId: string,
    replayed: boolean,
  ): DurableProcessConfirmFileResponseDto {
    return { file_id: fileId, state: FileObjectStates.QUARANTINED, replayed };
  }
}
