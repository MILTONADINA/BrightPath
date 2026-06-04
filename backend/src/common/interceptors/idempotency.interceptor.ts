import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  ConflictException,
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
 * Concurrency: the key row is RESERVED with an atomic unique-key insert before
 * the handler runs. Only the request that wins the insert executes the
 * mutation; a concurrent duplicate sees the reservation and gets 409 (rather
 * than both executing — the previous check-then-act allowed double execution).
 * A crashed request's reservation has a short TTL so the key is not locked for
 * 24h. All DB errors fail OPEN (run the handler) so a store hiccup can never
 * block a mutation.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);
  private static readonly DONE_TTL_MS = 24 * 60 * 60 * 1000; // completed: 24h
  private static readonly PENDING_TTL_MS = 60 * 1000; // reserved-but-unfinished: 60s
  private static readonly MUTATIONS = ['POST', 'PATCH', 'PUT', 'DELETE'];
  // Sentinel stored as the response while the handler is still running, so an
  // in-progress reservation is distinguishable from a completed null response.
  private static readonly PENDING = { __idempotencyPending: true };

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

    return from(this.reserve(key, method, path)).pipe(
      switchMap((res) => {
        if (res.state === 'completed') {
          this.logger.debug(`Idempotency cache hit: ${key}`);
          return of(res.response);
        }
        if (res.state === 'in_progress') {
          throw new ConflictException(
            'A request with this idempotency key is already being processed',
          );
        }
        // state === 'reserved' — we own the key; run the handler then persist.
        return next.handle().pipe(
          tap((response) => {
            void this.complete(key, response);
          }),
        );
      }),
    );
  }

  /**
   * Atomically reserve the key. Returns:
   *  - 'reserved'    we won the insert (or took over an expired row); run handler
   *  - 'completed'   a prior request already finished; return its response
   *  - 'in_progress' a concurrent request holds the key; caller should 409
   * Fails OPEN ('reserved') on any unexpected DB error.
   */
  private async reserve(
    key: string,
    method: string,
    path: string,
  ): Promise<{ state: 'reserved' | 'completed' | 'in_progress'; response?: unknown }> {
    const now = Date.now();
    const pendingExpiry = new Date(now + IdempotencyInterceptor.PENDING_TTL_MS);
    try {
      await this.prisma.idempotency_keys.create({
        data: {
          key,
          method,
          path,
          response: IdempotencyInterceptor.PENDING as Prisma.InputJsonValue,
          expires_at: pendingExpiry,
        },
      });
      return { state: 'reserved' };
    } catch (error) {
      if ((error as { code?: string })?.code !== 'P2002') {
        this.logger.warn(
          `Idempotency reserve failed (fail-open): ${String(error)}`,
        );
        return { state: 'reserved' };
      }
    }

    // Key already exists — inspect it.
    try {
      const row = await this.prisma.idempotency_keys.findFirst({
        where: { key },
        select: { response: true, expires_at: true },
      });
      if (!row || (row.expires_at && row.expires_at.getTime() <= now)) {
        // Expired (crashed request) or vanished — take over with a fresh
        // reservation so the key is not locked for 24h.
        await this.prisma.idempotency_keys.update({
          where: { key },
          data: {
            method,
            path,
            response: IdempotencyInterceptor.PENDING as Prisma.InputJsonValue,
            expires_at: pendingExpiry,
          },
        });
        return { state: 'reserved' };
      }
      const resp = row.response as { __idempotencyPending?: boolean } | null;
      if (resp && resp.__idempotencyPending === true) {
        return { state: 'in_progress' };
      }
      return { state: 'completed', response: resp ?? null };
    } catch (error) {
      this.logger.warn(
        `Idempotency inspect failed (fail-open): ${String(error)}`,
      );
      return { state: 'reserved' };
    }
  }

  /** Persist the real response under the key with the 24h TTL. Best-effort. */
  private async complete(key: string, response: unknown): Promise<void> {
    const jsonResponse =
      response === undefined
        ? Prisma.DbNull
        : (response as Prisma.InputJsonValue);
    try {
      await this.prisma.idempotency_keys.update({
        where: { key },
        data: {
          response: jsonResponse,
          expires_at: new Date(Date.now() + IdempotencyInterceptor.DONE_TTL_MS),
        },
      });
    } catch (error) {
      this.logger.warn(`Idempotency complete failed: ${String(error)}`);
    }
  }
}
