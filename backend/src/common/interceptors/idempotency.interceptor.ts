import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  ConflictException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { Observable, from, of, throwError } from 'rxjs';
import { catchError, concatMap, map, switchMap } from 'rxjs/operators';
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
 * A DB error on the RESERVE side fails CLOSED. Running without the durable
 * marker would make the interceptor itself authorize an untracked effect.
 *
 * INV-CONC-002 — the record that suppresses a re-execution must be durable
 * before the response is released, and an expired reservation is NOT evidence
 * that the mutation did not run:
 *  - complete() is AWAITED inside the response stream. It used to be a
 *    fire-and-forget `tap`, and this repo documents (audit.service.ts) that on
 *    Vercel serverless a post-response write is dropped when the instance
 *    freezes — so the only durable trace of an executed mutation could vanish.
 *  - an EXPIRED pending reservation is no longer taken over. The 60s TTL is a
 *    lease on the caller, not proof the handler never committed (the same
 *    reasoning as reserveInvoicePaymentAttempt). Taking it over re-ran the
 *    mutation: a retried partial payment was recorded twice. It is now promoted
 *    to an INDETERMINATE marker held for the full 24h dedup horizon and every
 *    retry is refused with 409 — fail closed, because the outcome is genuinely
 *    unknown and inventing "it did not run" is the defect.
 *  - a handler that THREW still releases its reservation (release() deletes the
 *    pending sentinel), so a genuinely failed mutation stays retryable.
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
  private static readonly DONE_TTL_MS = 24 * 60 * 60 * 1000;
  // The ordinary expired-row reaper deletes by expires_at alone. A 60-second
  // pending expiry therefore reopened the key before a retry could mark the
  // ambiguous outcome. Keep reservations for the same documented 24h horizon
  // as completed results; a failed handler explicitly releases its own row.
  private static readonly PENDING_TTL_MS = IdempotencyInterceptor.DONE_TTL_MS;
  private static readonly MUTATIONS = ['POST', 'PATCH', 'PUT', 'DELETE'];
  // Namespace for callers with no resolved tenant (unauthenticated). It can
  // never collide with a real tenant_id (UUID), so anonymous keys are isolated
  // from every tenant's keys.
  private static readonly NO_TENANT = '__none__';
  // Sentinel stored as the response while the handler is still running, so an
  // in-progress reservation is distinguishable from a completed null response.
  private static readonly PENDING = { __idempotencyPending: true };
  // Stored in place of PENDING once a reservation's lease has lapsed without a
  // recorded outcome. Distinguishable from PENDING so the 409 can say WHY.
  private static readonly INDETERMINATE = { __idempotencyIndeterminate: true };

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
        if (res.state === 'indeterminate') {
          // INV-CONC-002: a prior request reserved this key and never recorded
          // an outcome. Re-running could duplicate a committed mutation, and
          // assuming it did not run would be inventing state we do not have.
          throw new ConflictException({
            code: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
            message:
              'A previous request with this idempotency key did not record an ' +
              'outcome. Confirm whether it applied before retrying with a new key.',
          });
        }
        // state === 'reserved' — we own the key; run the handler then persist.
        return next.handle().pipe(
          // This catch MUST stay before completion. It handles only a handler
          // failure, where the effect did not complete and releasing is safe.
          // A completion-write failure happens downstream and must retain the
          // pending claim because the mutation may already have committed.
          catchError((err: unknown) =>
            from(this.release(storageKey)).pipe(
              switchMap(() => throwError(() => err)),
            ),
          ),
          // INV-CONC-002: AWAIT the completion write before the response is
          // released. Un-awaited, it is dropped whenever the serverless
          // instance freezes after responding, and the mutation then looks
          // un-executed to the next retry.
          concatMap((response: unknown) =>
            from(this.complete(storageKey, response)).pipe(map(() => response)),
          ),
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
   *  - 'reserved'      we won the insert (or took over a lapsed COMPLETED row)
   *  - 'completed'     a prior request already finished; return its response
   *  - 'in_progress'   a concurrent request holds a LIVE reservation; 409
   *  - 'indeterminate' a prior reservation lapsed with no recorded outcome; 409
   * Fails CLOSED on any unexpected DB error: no marker means no safe effect.
   */
  private async reserve(
    key: string,
    tenantId: string | undefined,
    method: string,
    path: string,
  ): Promise<{
    state: 'reserved' | 'completed' | 'in_progress' | 'indeterminate';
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
          status_code: 102,
          expires_at: pendingExpiry,
        },
      });
      return { state: 'reserved' };
    } catch (error) {
      if ((error as { code?: string })?.code !== 'P2002') {
        this.logger.warn('Idempotency reservation write failed');
        throw this.storageUnavailable();
      }
    }

    // Key already exists — inspect it.
    try {
      const row = await this.prisma.idempotency_keys.findFirst({
        where: { key },
        select: { response: true, expires_at: true },
      });
      if (!row) {
        // Vanished between the failed insert and this read. Only release()
        // deletes rows, and it deletes ONLY a reservation whose handler THREW —
        // nothing was applied, so re-reserving cannot duplicate an effect.
        await this.takeOver(key, tenantId, method, path, pendingExpiry);
        return { state: 'reserved' };
      }
      const resp = row.response as {
        __idempotencyPending?: boolean;
        __idempotencyIndeterminate?: boolean;
      } | null;
      const lapsed = !!row.expires_at && row.expires_at.getTime() <= now;

      if (resp?.__idempotencyIndeterminate === true) {
        return { state: 'indeterminate' };
      }
      if (resp?.__idempotencyPending === true) {
        // A LIVE reservation: a concurrent request owns the key.
        if (!lapsed) return { state: 'in_progress' };
        // INV-CONC-002: the lease lapsed with no recorded outcome. The handler
        // may well have committed (the completion write is exactly what a
        // frozen serverless instance drops), so re-running it is not safe and
        // "it never ran" is not a fact we have. Hold the key for the full dedup
        // horizon and refuse every retry until an operator reconciles it.
        await this.markIndeterminate(key);
        return { state: 'indeterminate' };
      }
      if (lapsed) {
        // A COMPLETED response past its 24h dedup horizon — the key is free
        // again by design.
        await this.takeOver(key, tenantId, method, path, pendingExpiry);
        return { state: 'reserved' };
      }
      return { state: 'completed', response: resp ?? null };
    } catch {
      this.logger.warn('Idempotency reservation lookup failed');
      throw this.storageUnavailable();
    }
  }

  private storageUnavailable(): ServiceUnavailableException {
    return new ServiceUnavailableException({
      code: 'IDEMPOTENCY_STORAGE_UNAVAILABLE',
      message:
        'The request could not be safely reserved. Please try again shortly.',
    });
  }

  /** Re-reserve an existing row for this request. */
  private async takeOver(
    key: string,
    tenantId: string | undefined,
    method: string,
    path: string,
    pendingExpiry: Date,
  ): Promise<void> {
    await this.prisma.idempotency_keys.update({
      where: { key },
      data: {
        tenant_id: tenantId ?? null,
        method,
        path,
        response: IdempotencyInterceptor.PENDING,
        status_code: 102,
        expires_at: pendingExpiry,
      },
    });
  }

  /**
   * Promote a lapsed reservation to the INDETERMINATE marker and hold it for
   * the full dedup horizon, so the expired-row reaper does not delete it and
   * hand the next retry a clean slate. Conditional on the row still being
   * PENDING so a concurrent completion is never clobbered. Best-effort: if the
   * write fails the caller still refuses this request (fail closed).
   */
  private async markIndeterminate(key: string): Promise<void> {
    try {
      await this.prisma.idempotency_keys.updateMany({
        where: {
          key,
          response: { equals: IdempotencyInterceptor.PENDING },
        },
        data: {
          response: IdempotencyInterceptor.INDETERMINATE,
          status_code: 409,
          expires_at: new Date(Date.now() + IdempotencyInterceptor.DONE_TTL_MS),
        },
      });
    } catch (error) {
      this.logger.warn(
        `Idempotency indeterminate mark failed: ${String(error)}`,
      );
    }
  }

  /** Persist the real response under the key before acknowledging success. */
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
          status_code: 200,
          expires_at: new Date(Date.now() + IdempotencyInterceptor.DONE_TTL_MS),
        },
      });
    } catch {
      // The mutation may already have committed. Keep PENDING intact so the
      // same key cannot repeat it, and do not acknowledge a success whose
      // durable replay record was not written.
      this.logger.warn('Idempotency completion write failed');
      throw new ServiceUnavailableException({
        code: 'IDEMPOTENCY_COMPLETION_FAILED',
        message:
          'The request outcome could not be recorded. Confirm its status before retrying.',
      });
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
            equals: IdempotencyInterceptor.PENDING,
          },
        },
      });
    } catch (error) {
      this.logger.warn(`Idempotency release failed: ${String(error)}`);
    }
  }
}
