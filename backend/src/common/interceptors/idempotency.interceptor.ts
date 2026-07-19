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
import { Observable, from, of, throwError } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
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
 *
 * Tenant isolation: `key` is a GLOBAL primary key, but the X-Idempotency-Key
 * header is client-supplied and frequently non-random (`invoice-123`,
 * timestamps), so two tenants can send the same value. The stored row key is
 * therefore namespaced with the caller's tenant_id (derived from the validated
 * JWT, never the body) — tenant A's `invoice-123` and tenant B's `invoice-123`
 * are distinct rows. Without this, tenant B would receive tenant A's cached
 * response (cross-tenant disclosure) and B's own mutation would be silently
 * skipped. Unauthenticated callers share a fixed namespace that can never
 * collide with any real tenant's keys.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);
  private static readonly DONE_TTL_MS = 24 * 60 * 60 * 1000; // completed: 24h
  private static readonly PENDING_TTL_MS = 60 * 1000; // reserved-but-unfinished: 60s
  private static readonly MUTATIONS = ['POST', 'PATCH', 'PUT', 'DELETE'];
  // Namespace for callers with no resolved tenant (unauthenticated). It can
  // never collide with a real tenant_id (UUID), so anonymous keys are isolated
  // from every tenant's keys.
  private static readonly NO_TENANT = '__none__';
  // Sentinel stored as the response while the handler is still running, so an
  // in-progress reservation is distinguishable from a completed null response.
  private static readonly PENDING = { __idempotencyPending: true };

  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    // Accept the platform-standard `idempotency-key` (every payment client sends
    // exactly that) as well as the legacy `x-idempotency-key`. Reading only the
    // x- variant made this global dedup net inert for 100% of real traffic.
    const headerVal =
      request.headers['idempotency-key'] ??
      request.headers['x-idempotency-key'];
    const key = Array.isArray(headerVal) ? headerVal[0] : headerVal;

    if (!key || !IdempotencyInterceptor.MUTATIONS.includes(request.method)) {
      return next.handle();
    }

    const method = request.method;
    const path = request.path || request.url || '';
    // Derive the tenant from the validated JWT (never the body). Namespace the
    // stored key with it so the same client-supplied X-Idempotency-Key from two
    // tenants resolves to two distinct rows — no cross-tenant cache hit.
    const tenantId = request.user?.tenant_id;
    const storageKey = IdempotencyInterceptor.storageKey(
      tenantId,
      method,
      path,
      key,
    );

    return from(this.reserve(storageKey, tenantId, method, path)).pipe(
      switchMap((res) => {
        if (res.state === 'completed') {
          this.logger.debug(`Idempotency cache hit: ${storageKey}`);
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
            void this.complete(storageKey, response);
          }),
          catchError((err) => {
            // The mutation genuinely FAILED. Release our PENDING reservation so
            // a legitimate retry of the failed request is not misleadingly
            // 409'd for its 60s TTL. complete() runs only on success, so on
            // this path the row is still PENDING — release() deletes only the
            // pending sentinel, never a row a prior call already COMPLETED.
            void this.release(storageKey);
            return throwError(() => err);
          }),
        );
      }),
    );
  }

  /**
   * Build the tenant-namespaced storage key for the `idempotency_keys` primary
   * key. Anonymous callers fall back to a fixed namespace that can never match
   * a real tenant UUID.
   */
  private static storageKey(
    tenantId: string | undefined,
    method: string,
    path: string,
    clientKey: string,
  ): string {
    // method+path are part of the key so a client that reuses one
    // X-Idempotency-Key value (the doc notes 'invoice-123'-style keys are
    // common) across two different endpoints doesn't get endpoint A's cached
    // response short-circuited into endpoint B — which would silently skip B.
    const ns = tenantId ?? IdempotencyInterceptor.NO_TENANT;
    return `${ns}:${method}:${path}:${clientKey}`;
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
    tenantId: string | undefined,
    method: string,
    path: string,
  ): Promise<{
    state: 'reserved' | 'completed' | 'in_progress';
    response?: unknown;
  }> {
    const now = Date.now();
    const pendingExpiry = new Date(now + IdempotencyInterceptor.PENDING_TTL_MS);
    try {
      await this.prisma.idempotency_keys.create({
        data: {
          key,
          tenant_id: tenantId ?? null,
          method,
          path,
          response: IdempotencyInterceptor.PENDING,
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
            tenant_id: tenantId ?? null,
            method,
            path,
            response: IdempotencyInterceptor.PENDING,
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

  /**
   * Release a still-PENDING reservation after the handler threw, so a retry of
   * the failed mutation can re-reserve instead of hitting a stale 409. Deletes
   * ONLY the pending sentinel row (never a COMPLETED response) so a concurrent
   * request that has since completed the key is left untouched. Best-effort.
   */
  private async release(key: string): Promise<void> {
    try {
      await this.prisma.idempotency_keys.deleteMany({
        where: {
          key,
          response: {
            equals: IdempotencyInterceptor.PENDING as Prisma.InputJsonValue,
          },
        },
      });
    } catch (error) {
      this.logger.warn(`Idempotency release failed: ${String(error)}`);
    }
  }
}
