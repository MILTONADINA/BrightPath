import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

type Headers = Record<string, string | string[] | undefined>;

/**
 * Effectful assignment-model mutations carry an `Idempotency-Key` (the legacy
 * `X-Idempotency-Key` is also read). It is stored with the attempt; the durable intent
 * is the body `intent_id`. A missing or oversized key is a typed refusal.
 */
export function requireIdempotencyKey(headers: Headers | undefined): string {
  const raw = headers?.['idempotency-key'] ?? headers?.['x-idempotency-key'];
  const key = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  if (!key || key.length > 255) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'An Idempotency-Key header of at most 255 characters is required.',
      { field: 'Idempotency-Key' },
    );
  }
  return key;
}
