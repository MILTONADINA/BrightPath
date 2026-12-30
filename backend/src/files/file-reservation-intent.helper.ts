import { createHash } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { FileObjectStorePort, STAGING_BUCKET } from './file-object-store.port';
import type { FileLifecycleScope } from './file-lifecycle.types';
import type {
  FileReservation,
  FileReservationRequest,
} from './file-reservation.service';

/**
 * OP-DEDUP-FU-FILES-INTENT: the request an intent id is bound to. The digest
 * covers the caller, the school leaf and every reservation field, so the same
 * intent with a different payload or actor is a conflict, never a new row.
 */
export function reservationDigest(
  scope: FileLifecycleScope,
  request: FileReservationRequest,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        scope.actorId,
        scope.organizationId ?? null,
        request.category,
        request.fileName,
        request.mimeType,
        request.sizeBytes,
      ]),
    )
    .digest('hex');
}

/**
 * Same tenant and intent returns the same reservation (a fresh one-purpose
 * capability for the same server-chosen address while it is still open).
 * A different request under the intent, or an intent whose reservation is
 * consumed or expired, is refused with 409.
 */
export async function replayReservation(
  prisma: PrismaService,
  store: FileObjectStorePort,
  scope: FileLifecycleScope,
  intentId: string,
  digest: string,
  now: Date,
): Promise<FileReservation | null> {
  const prior = await prisma.file_upload_intents.findFirst({
    where: { tenant_id: scope.tenantId, intent_id: intentId },
  });
  if (!prior) return null;
  if (prior.request_digest !== digest) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_CONFLICT,
      'This intent was used for a different upload.',
    );
  }
  if (prior.consumed_at || prior.expires_at <= now) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_CONFLICT,
      'This upload intent is no longer open.',
    );
  }
  const capability = await store.createUploadCapability(
    STAGING_BUCKET,
    prior.path,
  );
  if (!capability) {
    throw new DomainException(
      ErrorCode.INTERNAL_ERROR,
      'The upload could not be prepared. Try again.',
    );
  }
  return {
    reservationId: prior.id,
    uploadUrl: capability.url,
    expiresAt: prior.expires_at.toISOString(),
  };
}
