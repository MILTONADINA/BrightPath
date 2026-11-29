import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { isImpersonatedRequest } from '../common/request-identity';

const logger = new Logger('SyncWritePrincipal');

/**
 * A sync write acts only as the verified session principal. While
 * impersonating, `sub` is the IMPERSONATED user, so any authority read by it
 * would lend that user's role rows and grants to the impersonator
 * (request-identity: "Impersonation is absent in release 1 (FR-016):
 * refused, never resolved by reading either subject"). Every sync write
 * route therefore refuses an impersonated request, whatever the entity or
 * operation: POST /sync/intents, each item of /sync/intents/batch, the legacy
 * /sync/record routes and POST /sync/conflicts/:id/resolution. No payload
 * field names an actor; the DTOs are whitelisted.
 *
 * Returns the refusal (the registered OPERATION.NOT_PERMITTED, 403; batch
 * UNAUTHORIZED) or null. The log names the reason only, never a subject.
 */
export function impersonatedSyncWriteRefusal(
  req: Parameters<typeof isImpersonatedRequest>[0],
): DomainException | null {
  if (!isImpersonatedRequest(req)) return null;
  logger.warn('sync_write_denied_total{reason=impersonated}');
  return new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation is not permitted.',
  );
}

/** Throws the refusal for an impersonated request (single-operation routes). */
export function assertSyncWritePrincipal(
  req: Parameters<typeof isImpersonatedRequest>[0],
): void {
  const refusal = impersonatedSyncWriteRefusal(req);
  if (refusal) throw refusal;
}
