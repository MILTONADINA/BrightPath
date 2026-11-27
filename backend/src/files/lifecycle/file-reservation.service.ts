import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { DURABLE_PROCESS_FILES_INTAKE_OPERATIONS as CAP } from '../../common/capabilities/durable-process-files-intake.capabilities';
import type {
  DurableProcessFileReservationResponseDto,
  DurableProcessReacquireFileDto,
  DurableProcessReserveFileDto,
} from '../dto/durable-process-file-reservation.dto';
import { assertFileOperationAdmitted } from './file-lifecycle-admission';
import {
  FILE_LIFECYCLE_OPERATIONS as OPS,
  FILE_RESERVATION_TTL_SECONDS,
} from './file-lifecycle-policy';
import { assertFileAuthority, FileCaller } from './file-authority.helper';
import { FILE_OBJECT_STORE, FileObjectStore } from './file-object-store';
import { FileObjectStates } from './file-object-state';
import {
  assertSameReservationContract,
  assertServerAssignedLocation,
  assertTenantReservationQuota,
  newReservationRef,
  resolvePurposePolicy,
  serverPathFor,
} from './file-reservation-intake.helper';
import {
  advanceAcknowledgedOffset,
  assertPurposeStillAdmits,
  assertReservationOpen,
  loadOwnedReservation,
} from './file-reservation-lookup.helper';

interface ReservedTransfer {
  ref: string;
  serverPath: string;
  expiresAt: Date;
  offset: bigint;
}

/**
 * FR-011 reservation and FR-007 reacquisition. The capability is issued AFTER
 * the reservation commits and is never stored: only the opaque ref, the
 * server path and the acknowledged offset are durable.
 */
@Injectable()
export class FileReservationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStore,
  ) {}

  async reserve(
    dto: DurableProcessReserveFileDto,
    caller: FileCaller,
  ): Promise<DurableProcessFileReservationResponseDto> {
    assertFileOperationAdmitted(OPS.RESERVE);
    assertServerAssignedLocation(dto);
    resolvePurposePolicy(dto);
    await assertFileAuthority(
      this.prisma,
      caller,
      dto.scope_ref,
      CAP.FILE_RESERVE,
    );

    // One tenant lock orders replay lookup, quota and creation, so a
    // concurrent replay or a quota race yields one reservation or a refusal.
    const transfer = await withNaturalKeyLock(
      this.prisma,
      'file-reservation-tenant',
      [caller.tenantId],
      async (tx): Promise<ReservedTransfer> => {
        const now = new Date();
        const prior = await tx.file_reservations.findFirst({
          where: {
            tenant_id: caller.tenantId,
            caller: caller.userId,
            intent_id: dto.intent_id,
          },
          include: { file_objects: true },
        });
        if (prior) {
          assertSameReservationContract(prior.file_objects, dto);
          assertReservationOpen(prior, now);
          return {
            ref: prior.ref,
            serverPath: prior.file_objects.server_path,
            expiresAt: prior.expires_at,
            offset: prior.acknowledged_offset,
          };
        }

        await assertTenantReservationQuota(
          tx,
          caller.tenantId,
          dto.expected_bytes,
          now,
        );
        const objectId = randomUUID();
        const serverPath = serverPathFor(
          caller.tenantId,
          dto.scope_ref,
          dto.purpose,
          objectId,
        );
        const expiresAt = new Date(
          now.getTime() + FILE_RESERVATION_TTL_SECONDS * 1000,
        );
        await tx.file_objects.create({
          data: {
            id: objectId,
            tenant_id: caller.tenantId,
            organization_id: dto.scope_ref,
            state: FileObjectStates.RESERVED,
            server_path: serverPath,
            purpose: dto.purpose,
            bytes: BigInt(dto.expected_bytes),
            checksum: dto.checksum,
            content_type: dto.content_type,
            created_by: caller.userId,
          },
        });
        const ref = newReservationRef();
        await tx.file_reservations.create({
          data: {
            ref,
            object_id: objectId,
            tenant_id: caller.tenantId,
            organization_id: dto.scope_ref,
            caller: caller.userId,
            expires_at: expiresAt,
            acknowledged_offset: BigInt(0),
            intent_id: dto.intent_id,
          },
        });
        return { ref, serverPath, expiresAt, offset: BigInt(0) };
      },
    );
    return this.withFreshCapability(transfer);
  }

  /** FR-007: fresh capability under revalidated authority, or a typed denial. */
  async reacquire(
    ref: string,
    dto: DurableProcessReacquireFileDto,
    caller: FileCaller,
  ): Promise<DurableProcessFileReservationResponseDto> {
    assertFileOperationAdmitted(OPS.REACQUIRE);
    const reservation = await loadOwnedReservation(this.prisma, ref, caller);
    await assertFileAuthority(
      this.prisma,
      caller,
      reservation.organization_id,
      CAP.FILE_RESERVE,
    );
    const now = new Date();
    assertReservationOpen(reservation, now);
    assertPurposeStillAdmits(reservation);
    const offset = BigInt(dto.offset);
    await advanceAcknowledgedOffset(
      this.prisma,
      reservation,
      caller,
      offset,
      now,
    );
    return this.withFreshCapability({
      ref: reservation.ref,
      serverPath: reservation.file_objects.server_path,
      expiresAt: reservation.expires_at,
      offset,
    });
  }

  private async withFreshCapability(
    transfer: ReservedTransfer,
  ): Promise<DurableProcessFileReservationResponseDto> {
    // The provider fixes the capability lifetime; it may outlive the
    // reservation, so both expiries are disclosed (INV-STORAGE-010).
    const capability = await this.store.issueUploadCapability(
      transfer.serverPath,
    );
    return {
      reservation_ref: transfer.ref,
      capability: {
        url: capability.url,
        expires_at: capability.expires_at.toISOString(),
      },
      offset: Number(transfer.offset),
      expires_at: transfer.expiresAt.toISOString(),
    };
  }
}
