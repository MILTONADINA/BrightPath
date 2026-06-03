import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { Observable, from, of } from 'rxjs';
import { switchMap, tap } from 'rxjs/operators';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Idempotency Interceptor (Batch 6.5 — Render→Vercel Phase 3)
 *
 * Prevents duplicate mutations by caching responses keyed by the
 * `X-Idempotency-Key` header in Postgres (`idempotency_keys`). Postgres-backed
 * rather than an in-memory Map so a retried request that lands on a DIFFERENT
 * serverless instance still returns the original response instead of
 * re-executing the mutation (critical for payment/finance writes on Vercel).
 *
 * Client sends `X-Idempotency-Key: <uuid>` on POST/PATCH/PUT/DELETE. A repeat
 * within 24h returns the stored response without re-running the handler.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);
  private static readonly TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
  private static readonly MUTATIONS = ['POST', 'PATCH', 'PUT', 'DELETE'];

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const headerVal = request.headers['x-idempotency-key'];
    const key = Array.isArray(headerVal) ? headerVal[0] : headerVal;

    if (!key || !IdempotencyInterceptor.MUTATIONS.includes(request.method)) {
      return next.handle();
    }

    const method = request.method;
    const path = request.path || request.url || '';

    return from(this.lookup(key)).pipe(
      switchMap((cached) => {
        if (cached.hit) {
          this.logger.debug(`Idempotency cache hit: ${key}`);
          return of(cached.response);
        }
        return next.handle().pipe(
          tap((response) => {
            // Fire-and-forget; a store failure must never break the response.
            void this.store(key, method, path, response);
          }),
        );
      }),
    );
  }

  /** Look up a non-expired cached response. Fails open (miss) on any error. */
  private async lookup(
    key: string,
  ): Promise<{ hit: boolean; response: unknown }> {
    try {
      const row = await this.prisma.idempotency_keys.findFirst({
        where: { key, expires_at: { gt: new Date() } },
        select: { response: true },
      });
      if (!row) return { hit: false, response: null };
      return { hit: true, response: row.response ?? null };
    } catch (error) {
      this.logger.warn(
        `Idempotency lookup failed (fail-open): ${String(error)}`,
      );
      return { hit: false, response: null };
    }
  }

  /** Persist the response under the key with a 24h TTL. Best-effort. */
  private async store(
    key: string,
    method: string,
    path: string,
    response: unknown,
  ): Promise<void> {
    const expires_at = new Date(Date.now() + IdempotencyInterceptor.TTL_MS);
    const jsonResponse =
      response === undefined
        ? Prisma.DbNull
        : (response as Prisma.InputJsonValue);
    try {
      await this.prisma.idempotency_keys.upsert({
        where: { key },
        create: { key, method, path, response: jsonResponse, expires_at },
        update: { response: jsonResponse, expires_at },
      });
    } catch (error) {
      this.logger.warn(`Idempotency store failed: ${String(error)}`);
    }
  }
}
