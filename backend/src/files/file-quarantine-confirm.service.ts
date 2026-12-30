import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FILE_OBJECT_STORE,
  FileObjectStorePort,
  STAGING_BUCKET,
} from './file-object-store.port';
import { verifyStagedObject } from './file-byte-verification.helper';
import { assertUploadPurpose } from './upload-content-policy.helper';
import { assertFileLifecycleAuthority } from './file-lifecycle-authority.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import {
  FileLifecycleView,
  toFileLifecycleView,
} from './file-lifecycle-view.helper';

type ConfirmClient = Pick<
  Prisma.TransactionClient,
  'file_records' | 'file_upload_intents'
>;

function reservationInvalid(): never {
  // One uniform outcome for absent, foreign, consumed, expired or tombstoned
  // reservations: confirmation never discloses which one applied.
  throw new DomainException(
    ErrorCode.FILE_RESERVATION_INVALID,
    'The reservation is not valid for confirmation.',
  );
}

/**
 * FR-004: confirmation verifies the reservation, the exact provider object and
 * version, the received byte count, the detected type/signature and the
 * digest; consumes the reservation atomically; and moves the object ONLY to
 * QUARANTINED. It never scans, marks usable, publishes or attaches.
 */
@Injectable()
export class FileQuarantineConfirmService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStorePort,
  ) {}

  async confirmIntoQuarantine(
    scope: FileLifecycleScope,
    reservationId: string,
  ): Promise<FileLifecycleView> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'file.confirm');
    const intent = await this.prisma.file_upload_intents.findFirst({
      where: {
        id: reservationId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        requested_by: scope.actorId,
      },
    });
    if (!intent) reservationInvalid();

    // Idempotent re-confirmation for the original uploader; a tombstoned
    // path is refused, never resurrected.
    const existing = await this.prisma.file_records.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        path: intent.path,
      },
    });
    if (existing) {
      if (existing.deleted_at || existing.uploaded_by !== scope.actorId) {
        reservationInvalid();
      }
      return toFileLifecycleView(existing);
    }
    if (intent.consumed_at || intent.expires_at <= new Date()) {
      reservationInvalid();
    }

    assertUploadPurpose(intent.category, intent.mime_type, intent.size_bytes);
    const object = await this.store.readObject(STAGING_BUCKET, intent.path);
    const result = verifyStagedObject(object, {
      sizeBytes: intent.size_bytes,
      mimeType: intent.mime_type,
    });
    if (!result.ok) {
      // The reservation stays valid so the same caller may retry the exact
      // transfer while it is unexpired; nothing is registered.
      throw new DomainException(
        ErrorCode.FILE_RESERVATION_INVALID,
        'The transferred object does not match the reservation.',
        { reason: result.reason },
      );
    }
    const { verified } = result;

    const row = await this.prisma.$transaction(async (tx: ConfirmClient) => {
      const now = new Date();
      const claim = await tx.file_upload_intents.updateMany({
        where: {
          id: intent.id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          requested_by: scope.actorId,
          consumed_at: null,
          expires_at: { gt: now },
        },
        data: { consumed_at: now },
      });
      if (claim.count !== 1) reservationInvalid();
      return tx.file_records.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          path: intent.path,
          file_name: intent.file_name,
          mime_type: intent.mime_type,
          size_bytes: BigInt(verified.bytes),
          category: intent.category,
          url: '',
          uploaded_by: scope.actorId,
          lifecycle_state: 'QUARANTINED',
          staging_version: verified.version,
          verified_digest: verified.digest,
          verified_bytes: BigInt(verified.bytes),
          verified_signature: verified.signature,
          verified_at: now,
        },
      });
    });
    return toFileLifecycleView(row);
  }
}
