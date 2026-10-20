import { BadRequestException, applyDecorators } from '@nestjs/common';
import { ApiHeader, ApiResponse } from '@nestjs/swagger';
import type { IncomingHttpHeaders } from 'http';

const KEY_SHAPE = /^[A-Za-z0-9_-]{8,128}$/;

/**
 * Effectful session mutations carry a client-generated operation key
 * (INV-CONC-002). The durable reservation itself is the global
 * IdempotencyInterceptor, which keys on this same header; a mutation without
 * one would bypass it, so the route refuses to run unkeyed.
 */
export function requireActivityIdempotencyKey(
  headers: IncomingHttpHeaders,
): string {
  const raw = headers['idempotency-key'] ?? headers['x-idempotency-key'];
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (typeof key !== 'string' || !KEY_SHAPE.test(key)) {
    throw new BadRequestException(
      'A valid Idempotency-Key header (8-128 characters) is required',
    );
  }
  return key;
}

/** Documents the required key header and the duplicate/in-flight outcome. */
export function ApiActivityIdempotencyKey() {
  return applyDecorators(
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description: 'Stable identity for this logical mutation; reuse on retry',
    }),
    ApiResponse({
      status: 409,
      description:
        'The key is still in flight or its outcome is indeterminate, or the target state conflicts',
    }),
  );
}
