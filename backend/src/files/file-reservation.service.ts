import { randomUUID } from 'crypto';
import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FILE_SIZE_LIMITS, FileCategory, isMimeTypeAllowed } from './dto';
import {
  FILE_OBJECT_STORE,
  FileObjectStorePort,
  STAGING_BUCKET,
} from './file-object-store.port';
import { assertFileLifecycleAuthority } from './file-lifecycle-authority.helper';
import type { FileLifecycleScope } from './file-lifecycle.types';
import { normalizeUploadFilename } from './upload-content-policy.helper';
import {
  reservationDigest,
  replayReservation,
} from './file-reservation-intent.helper';

/** Reservation lifetime: the existing upload-intent window (unactivated). */
export const RESERVATION_TTL_SECONDS = 600;
/** Provisional per-tenant open-reservation quota (spec API Requirements, LB-34). */
export const OPEN_RESERVATION_QUOTA = 50;

export interface FileReservationRequest {
  category: FileCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** OP-DEDUP-FU-FILES-INTENT: the caller's durable intent id. */
  intentId?: string;
}

export interface FileReservation {
  reservationId: string;
  uploadUrl: string;
  expiresAt: string;
}

/**
 * FR-003 step 1: reservation. The server chooses an opaque object address
 * with no tenant-guessable structure; the client receives only a one-purpose,
 * short-lived transfer capability for that address and never the path, a
 * service credential or a read URL. The reservation is bound to caller,
 * tenant, school leaf, category, expected size and type.
 */
@Injectable()
export class FileReservationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FILE_OBJECT_STORE) private readonly store: FileObjectStorePort,
  ) {}

  async reserve(
    scope: FileLifecycleScope,
    request: FileReservationRequest,
  ): Promise<FileReservation> {
    await assertFileLifecycleAuthority(this.prisma, scope, 'file.reserve');
    if (request.sizeBytes > FILE_SIZE_LIMITS[request.category]) {
      throw new DomainException(
        ErrorCode.FILE_SIZE_EXCEEDED,
        'The file is too large for this category.',
      );
    }
    if (!isMimeTypeAllowed(request.mimeType, request.category)) {
      throw new DomainException(
        ErrorCode.FILE_TYPE_NOT_ALLOWED,
        'The file type is not allowed for this category.',
      );
    }
    const now = new Date();
    const digest = reservationDigest(scope, request);
    if (request.intentId) {
      const replayed = await replayReservation(
        this.prisma,
        this.store,
        scope,
        request.intentId,
        digest,
        now,
      );
      if (replayed) return replayed;
    }
    const open = await this.prisma.file_upload_intents.count({
      where: {
        tenant_id: scope.tenantId,
        consumed_at: null,
        expires_at: { gt: now },
      },
    });
    if (open >= OPEN_RESERVATION_QUOTA) {
      // Refused before any capability is issued.
      throw new DomainException(
        ErrorCode.QUOTA_EXCEEDED,
        'Too many open uploads. Try again later.',
      );
    }

    const path = `${randomUUID()}/${randomUUID()}`;
    const expiresAt = new Date(now.getTime() + RESERVATION_TTL_SECONDS * 1000);
    const intent = await this.prisma.file_upload_intents
      .create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          path,
          requested_by: scope.actorId,
          category: request.category,
          file_name: normalizeUploadFilename(request.fileName),
          mime_type: request.mimeType,
          size_bytes: BigInt(request.sizeBytes),
          expires_at: expiresAt,
          intent_id: request.intentId ?? null,
          request_digest: request.intentId ? digest : null,
        },
      })
      .catch(async (error: { code?: string }) => {
        // A concurrent reserve under the same intent won the unique index.
        if (error?.code !== 'P2002' || !request.intentId) throw error;
        const raced = await replayReservation(
          this.prisma,
          this.store,
          scope,
          request.intentId,
          digest,
          now,
        );
        if (!raced) throw error;
        return { id: raced.reservationId, raced };
      });
    if ('raced' in intent && intent.raced) return intent.raced;
    const capability = await this.store.createUploadCapability(
      STAGING_BUCKET,
      path,
    );
    if (!capability) {
      throw new DomainException(
        ErrorCode.INTERNAL_ERROR,
        'The upload could not be prepared. Try again.',
      );
    }
    return {
      reservationId: intent.id,
      uploadUrl: capability.url,
      expiresAt: expiresAt.toISOString(),
    };
  }
}
