import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * A draft lost a unique race and no row of this school carries the intent: the
 * intent id belongs to another request of the tenant.
 */
export function securityIntentConflict(): Promise<never> {
  return Promise.reject(
    new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent id was already used for a different request',
    ),
  );
}
