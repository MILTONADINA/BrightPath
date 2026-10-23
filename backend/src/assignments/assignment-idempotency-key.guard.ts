import {
  applyDecorators,
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import type { Request } from 'express';

const ASSIGNMENT_IDEMPOTENCY_KEY = /^[A-Za-z0-9][A-Za-z0-9_:.-]{7,127}$/;

/**
 * Declared durable idempotency contract for the assignment POSTs that create
 * rows or stored objects with no natural key (reminder rules, attachments).
 *
 * The caller MUST send a stable `Idempotency-Key`; the app-wide
 * IdempotencyInterceptor (Postgres-backed `idempotency_keys`, tenant-, method-
 * and path-namespaced, request- and principal-fingerprinted) then replays the
 * first response for the same key and refuses a concurrent or indeterminate
 * duplicate with 409. That interceptor no-ops when the header is absent, so
 * this guard turns an absent key into a 400 instead of an unprotected write.
 *
 * Multipart note: the interceptor runs before multer, so the fingerprint binds
 * the route params and the key, not the file bytes; one key is one upload.
 */
@Injectable()
export class AssignmentIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const header = context.switchToHttp().getRequest<Request>().headers[
      'idempotency-key'
    ];
    const key = Array.isArray(header) ? header[0] : header;
    if (typeof key !== 'string' || !ASSIGNMENT_IDEMPOTENCY_KEY.test(key)) {
      throw new BadRequestException(
        'A valid Idempotency-Key header (8-128 characters) is required',
      );
    }
    return true;
  }
}

/** Require the key on a route and document it in OpenAPI. */
export const RequireAssignmentIdempotencyKey = () =>
  applyDecorators(
    UseGuards(AssignmentIdempotencyKeyGuard),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description:
        'Stable key per logical operation (8-128 chars); a replay returns the first response without repeating the effect',
    }),
  );
