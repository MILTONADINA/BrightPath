import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Body-intent replay (INV-CONC-006): the same intent with the same semantic
 * digest returns the committed effect; the same intent with a different body
 * is refused, never re-executed or overwritten.
 */
export function replayOrConflict<T extends { request_digest: string }>(
  existing: T | null,
  digest: string,
): T | null {
  if (!existing) return null;
  if (existing.request_digest !== digest) throw intentConflict();
  return existing;
}

export function intentConflict(): DomainException {
  return new DomainException(
    ErrorCode.PROFILE_INTENT_CONFLICT,
    'This intent was already used for a different request.',
  );
}
