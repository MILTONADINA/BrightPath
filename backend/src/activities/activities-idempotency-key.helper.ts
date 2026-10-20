import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { ApiHeader, ApiResponse } from '@nestjs/swagger';
import type { IncomingHttpHeaders } from 'http';
import type { Request } from 'express';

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

/**
 * Requires the key (via ActivityIdempotencyKeyGuard, before the global
 * interceptor can reserve it) and documents the header and the
 * duplicate/in-flight outcome.
 */
export function ApiActivityIdempotencyKey() {
  return applyDecorators(
    UseGuards(ActivityIdempotencyKeyGuard),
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

/**
 * Route guard that runs the key-shape check BEFORE the global
 * IdempotencyInterceptor. Guards precede interceptors, so a malformed key such
 * as `abc` is refused with 400 and never reaches the interceptor's durable
 * reservation (which would otherwise hold it for 24 hours and answer every
 * corrected-body retry under the same key with 409).
 */
@Injectable()
export class ActivityIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    requireActivityIdempotencyKey(request.headers);
    return true;
  }
}
