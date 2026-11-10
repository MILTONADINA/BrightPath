import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-019: every effectful admissions route carries an Idempotency-Key header. The
 * global IdempotencyInterceptor binds that key to the actor, scope and request
 * content, but it passes a request without a key straight through, so this guard
 * refuses the request before any domain read or write. It runs after the release
 * and authentication guards, so a disabled profile still answers first.
 */
@Injectable()
export class AdmissionsIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const header =
      request.headers['idempotency-key'] ??
      request.headers['x-idempotency-key'];
    const value = Array.isArray(header) ? header[0] : header;
    if (typeof value === 'string' && value.trim().length > 0) return true;
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REQUIRED,
      'An Idempotency-Key header is required for this admissions operation.',
    );
  }
}
