import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

type HeaderRequest = {
  headers: Record<string, string | string[] | undefined>;
};

/**
 * Requires the Idempotency-Key header on every effectful LMS offline route
 * (SECURITY_SPEC 1.5). The global IdempotencyInterceptor only acts when the
 * header is present (and answers IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST
 * on a reused key), so each mutation declares this guard; the body intent_id
 * is the logical-effect key bound to a stored digest by the service.
 */
@Injectable()
export class LmsOfflineIdempotencyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<HeaderRequest>();
    const raw =
      req.headers['idempotency-key'] ?? req.headers['x-idempotency-key'];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value !== 'string' || value.trim() === '') {
      throw new DomainException(
        ErrorCode.LMS_OFFLINE_IDEMPOTENCY_KEY_REQUIRED,
        'The Idempotency-Key header is required for this operation.',
      );
    }
    return true;
  }
}
