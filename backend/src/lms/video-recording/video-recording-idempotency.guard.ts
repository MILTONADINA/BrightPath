import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * Every recording transition carries an Idempotency-Key header (Security:
 * Idempotency). The global IdempotencyInterceptor binds the key to actor,
 * scope and body but passes a key-less request through, so this guard
 * refuses it before any domain read. The body `intent_id` is the durable
 * per-transition intent the services replay on.
 */
@Injectable()
export class VideoRecordingIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const header =
      request.headers['idempotency-key'] ??
      request.headers['x-idempotency-key'];
    const value = Array.isArray(header) ? header[0] : header;
    if (typeof value === 'string' && value.trim().length > 0) return true;
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'An Idempotency-Key header is required for recording transitions.',
    );
  }
}
