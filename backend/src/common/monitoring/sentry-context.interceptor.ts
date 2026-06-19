import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { Observable } from 'rxjs';
import { SentryService } from './sentry.service';

/**
 * Attaches the authenticated user/tenant to the Sentry scope for every request
 * that carries a validated JWT (populated by SupabaseGuard/SupabaseStrategy).
 *
 * Without this, backend 500s forwarded by HttpExceptionFilter are anonymous —
 * you cannot tell which user or tenant hit the error. This runs after the guard
 * so `req.user` is present for protected routes; public/anonymous requests are
 * left untouched. SentryService is a no-op when @sentry/node or the DSN is
 * absent, so this is safe in every environment.
 */
@Injectable()
export class SentryContextInterceptor implements NestInterceptor {
  constructor(private readonly sentryService: SentryService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const user = req.user;

    if (user?.sub) {
      this.sentryService.setUser(user.sub, user.tenant_id ?? '');
    }

    return next.handle();
  }
}
