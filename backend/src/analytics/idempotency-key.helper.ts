import { BadRequestException } from '@nestjs/common';

const MAX_KEY_LENGTH = 200;

/**
 * The durable replay guard is the global IdempotencyInterceptor, which acts
 * only when the client sends `Idempotency-Key` (or the legacy
 * `X-Idempotency-Key`). A create without one cannot be deduplicated, so a
 * retried POST would insert a second row: require the header instead.
 */
export function requireIdempotencyKey(
  headers: Record<string, string | string[] | undefined> | undefined,
): string {
  const raw = headers?.['idempotency-key'] ?? headers?.['x-idempotency-key'];
  const key = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  if (!key || key.length > MAX_KEY_LENGTH) {
    throw new BadRequestException(
      `Idempotency-Key header (1-${MAX_KEY_LENGTH} characters) is required`,
    );
  }
  return key;
}
