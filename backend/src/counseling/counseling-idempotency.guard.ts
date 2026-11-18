import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

type HeaderRequest = {
  headers: Record<string, string | string[] | undefined>;
};

/**
 * Requires the Idempotency-Key header on every effectful counseling route
 * (SECURITY_SPEC 1.5; features/feature-10-counseling.md API Requirements). The
 * shared IdempotencyInterceptor is global and only acts when the header is
 * present, so each counseling mutation declares this guard explicitly and a
 * missing header is refused before any domain read. The body intent_id is the
 * logical-effect key and is bound to a stored request digest by the service.
 */
@Injectable()
export class CounselingIdempotencyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<HeaderRequest>();
    const raw =
      req.headers['idempotency-key'] ?? req.headers['x-idempotency-key'];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value !== 'string' || value.trim() === '') {
      throw new DomainException(
        ErrorCode.COUNSELING_IDEMPOTENCY_KEY_REQUIRED,
        'The Idempotency-Key header is required for this operation.',
      );
    }
    return true;
  }
}
