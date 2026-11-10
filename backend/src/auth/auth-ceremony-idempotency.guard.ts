import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import type { Request } from 'express';

/** Documents the required Idempotency-Key header so generated clients send it. */
export const ApiIdempotencyKey = () =>
  ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description:
      'Client-chosen key for this one intended effect (8-255 characters).',
    schema: { type: 'string', minLength: 8, maxLength: 255 },
  });

/**
 * Ceremony routes require a client-chosen Idempotency-Key (SECURITY_SPEC 1.5,
 * FR-015). The header is validated here; the global IdempotencyInterceptor
 * replays the stored response for routes that do not opt out.
 */
@Injectable()
export class CeremonyIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const raw =
      request.headers['idempotency-key'] ??
      request.headers['x-idempotency-key'];
    const key = Array.isArray(raw) ? raw[0] : raw;
    if (typeof key !== 'string' || key.length < 8 || key.length > 255)
      throw new BadRequestException({
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'An Idempotency-Key header is required.',
      });
    return true;
  }
}
