import {
  applyDecorators,
  CallHandler,
  CanActivate,
  ExecutionContext,
  Injectable,
  NestInterceptor,
  Type,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** The verified principal, carrying the school this request names, if any. */
export type SecuritySchoolUser = { securitySchoolId?: string };

/**
 * Feature 33 AC-SCHOOL-PICK: notes the `school_id` a request names, for the
 * school resolver to accept or refuse. It admits nothing by itself. It runs
 * after SupabaseGuard and before every guard or handler that reads the school.
 */
@Injectable()
export class SecuritySchoolSelectionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: SecuritySchoolUser }>();
    if (!request.user) return true;
    const body = request.body as { school_id?: unknown } | undefined;
    const chosen: unknown = body?.school_id ?? request.query?.school_id;
    delete request.user.securitySchoolId;
    if (chosen === undefined) return true;
    if (typeof chosen !== 'string' || !isUUID(chosen)) {
      throw new DomainException(
        ErrorCode.SECURITY_SCHOOL_SCOPE_REQUIRED,
        'A leaf-school scope is required for security operations',
      );
    }
    request.user.securitySchoolId = chosen.toLowerCase();
    return true;
  }
}

/**
 * Takes the selector out of the request before the pipe builds the DTO, so no
 * handler spreads it into a record or a digest. As an interceptor it runs after
 * the global idempotency fingerprint, which therefore still sees the school: a
 * key reused for another school is not replayed.
 */
@Injectable()
export class SecuritySchoolStripInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest<Request>();
    const body = request.body as Record<string, unknown> | undefined;
    if (body?.school_id !== undefined) delete body.school_id;
    if (request.query?.school_id !== undefined) {
      // Express 5 derives `query` on each read: replace the property.
      const rest = { ...request.query };
      delete rest.school_id;
      Object.defineProperty(request, 'query', {
        value: rest,
        configurable: true,
      });
    }
    return next.handle();
  }
}

/** The guards and the strip of a route that may name `school_id`, in order. */
export const SecuritySchoolScoped = (...guards: Type<CanActivate>[]) =>
  applyDecorators(
    UseGuards(SupabaseGuard, SecuritySchoolSelectionGuard, ...guards),
    UseInterceptors(SecuritySchoolStripInterceptor),
  );
