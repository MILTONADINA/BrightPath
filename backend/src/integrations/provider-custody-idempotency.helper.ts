import { BadRequestException } from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

/**
 * Feature 73 effectful mutations (disconnect, file promote/reject/attach)
 * carry a client-generated `idempotency-key`. The global
 * IdempotencyInterceptor replays the first response for the same key and
 * request (IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST otherwise); requiring
 * the key here means a retry can never apply a transition twice. OAuth start
 * and callback are deliberately not idempotent replays (spec API Requirements).
 */
export function requireProviderCustodyIdempotencyKey(
  value: string | undefined,
): string {
  if (typeof value !== 'string' || !IDEMPOTENCY_KEY.test(value)) {
    throw new BadRequestException('A valid idempotency-key header is required');
  }
  return value;
}

/** OpenAPI documentation for the required `idempotency-key` header. */
export function ProviderCustodyIdempotencyHeader() {
  return ApiHeader({
    name: 'idempotency-key',
    required: true,
    description:
      'Client-generated key, 8-128 characters of letters, digits, "_" or "-". A retry with the same key and body replays the first response.',
  });
}
