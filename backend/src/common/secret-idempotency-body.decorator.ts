import { SetMetadata } from '@nestjs/common';

export const SECRET_IDEMPOTENCY_BODY_KEY = 'secretIdempotencyBody';

/**
 * Marks a route whose request body carries a secret (password, invitation
 * token, TOTP code). The IdempotencyInterceptor then fingerprints the body with
 * a keyed HMAC under the server secret instead of a bare SHA-256, so the stored
 * row cannot be brute-forced by a reader of idempotency_keys.
 */
export const SecretIdempotencyBody = () =>
  SetMetadata(SECRET_IDEMPOTENCY_BODY_KEY, true);
