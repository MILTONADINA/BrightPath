import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { payrollIdempotencyKeyRequired } from './payroll-errors';

/**
 * The shared IdempotencyInterceptor (global APP_INTERCEPTOR) only deduplicates
 * a request that carries an Idempotency-Key (or legacy X-Idempotency-Key)
 * header; without one it lets the mutation through untracked. Effectful payroll
 * document and export routes therefore refuse a request with no key, so every
 * such effect is bound to one durable key plus its body intent_id.
 */
@Injectable()
export class PayrollIdempotencyKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const raw =
      request.headers['idempotency-key'] ??
      request.headers['x-idempotency-key'];
    const key = Array.isArray(raw) ? raw[0] : raw;
    if (
      typeof key !== 'string' ||
      key.trim().length === 0 ||
      key.length > 255
    ) {
      throw payrollIdempotencyKeyRequired();
    }
    return true;
  }
}
