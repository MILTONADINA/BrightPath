import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  ConflictException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { Observable, from, of, throwError } from 'rxjs';
import { catchError, concatMap, map, switchMap } from 'rxjs/operators';
import { PrismaService } from '../../prisma/prisma.service';
import {
  idempotencyFingerprint,
  keyedIdempotencyFingerprint,
} from '../idempotency-fingerprint.helper';
import { ProvenNoEffectConflict } from '../errors/proven-no-effect-conflict.exception';
import { SKIP_IDEMPOTENCY_KEY } from '../skip-idempotency.decorator';
import { SECRET_IDEMPOTENCY_BODY_KEY } from '../secret-idempotency-body.decorator';

type IdempotencyEnvelope = {
  __idempotencyVersion: 2;
  requestFingerprint: string;
  principalFingerprint: string;
  __idempotencyPending?: true;
  __idempotencyIndeterminate?: true;
  __idempotencyCompleted?: true;
  response?: Prisma.InputJsonValue | null;
  responseWasUndefined?: true;
};

type IdempotencyRequest = Request & {
  user?: Express.User & {
    actorSub?: string;
    impersonationSessionId?: string;
  };
  authorizedRoles?: string[];
  organizationScope?: {
    tenantWide?: boolean;
    organizationIds?: string[];
  };
  roleRows?: Array<{ role?: string; organization_id?: string | null }>;
  authorizedRoleRows?: Array<{
    role?: string;
    organization_id?: string | null;
  }>;
};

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
 *  - a generic handler error is not proof that no effect committed (an audit,
 *    serialization or downstream call may throw after the write). The claim is
 *    therefore promoted to INDETERMINATE before the error is returned. Only an
 *    endpoint-specific transaction boundary could prove a safe release.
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
  // as completed results; handler errors are promoted to indeterminate.
  private static readonly PENDING_TTL_MS = IdempotencyInterceptor.DONE_TTL_MS;
  private static readonly MUTATIONS = ['POST', 'PATCH', 'PUT', 'DELETE'];
  // Namespace for callers with no resolved tenant (unauthenticated). It can
  // never collide with a real tenant_id (UUID), so anonymous keys are isolated
  // from every tenant's keys.
  private static readonly NO_TENANT = '__none__';
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector = new Reflector(),
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    // Routes or controllers that opt out (ADR-005 session ceremonies, the paused
    // contact form) never touch the cache:
    // their callers are not identified here, so a shared key would replay one
    // caller's response to another. See SkipIdempotency.
    const skip = this.reflector.getAllAndOverride<boolean | undefined>(
      SKIP_IDEMPOTENCY_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (skip === true) return next.handle();
    const request = context.switchToHttp().getRequest<IdempotencyRequest>();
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
    const principalFingerprint =
      IdempotencyInterceptor.principalFingerprint(request);
    // INV-CONC-008: one client key denotes one actor/scope/request effect.
    const requestInput = {
      // Headers, cookies, IP, user-agent and tracing data are deliberately
      // excluded: they are transport metadata, not mutation inputs. The
      // authenticated principal/scope is bound separately in the envelope.
      body: request.body as unknown,
      query: request.query,
      params: request.params,
    };
    const secretBody =
      this.reflector.getAllAndOverride<boolean | undefined>(
        SECRET_IDEMPOTENCY_BODY_KEY,
        [context.getHandler(), context.getClass()],
      ) === true;
    const secret = process.env.ENCRYPTION_KEY;
    // A body carrying a password, invitation token or TOTP code is keyed by the
    // server secret: a bare SHA-256 of it would be brute-forceable from the
    // stored row. Fails closed (no row is written) when the secret is absent.
    if (secretBody && !secret) {
      return throwError(
        () =>
          new ServiceUnavailableException({
            code: 'IDEMPOTENCY_STORAGE_UNAVAILABLE',
            message:
              'The request could not be safely reserved. Please try again shortly.',
          }),
      );
    }
    const requestFingerprint =
      secretBody && secret
        ? keyedIdempotencyFingerprint(
            'brightpath-idempotency-request-v2',
            requestInput,
            secret,
          )
        : idempotencyFingerprint(
            'brightpath-idempotency-request-v2',
            requestInput,
          );
    const storageKey = IdempotencyInterceptor.storageKey(
      tenantId,
      method,
      path,
      key,
    );

    return from(
      this.reserve(
        storageKey,
        tenantId,
        method,
        path,
        requestFingerprint,
        principalFingerprint,
      ),
    ).pipe(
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
        if (res.state === 'request_mismatch') {
          throw new ConflictException({
            code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
            message:
              'This idempotency key is already bound to different request content.',
          });
        }
        if (res.state === 'legacy_unbound') {
          throw new ConflictException({
            code: 'IDEMPOTENCY_LEGACY_RECORD_UNBOUND',
            message:
              'This live legacy idempotency record cannot be safely matched to request content. Use a new key.',
          });
        }
        // state === 'reserved' — we own the key; run the handler then persist.
        return next.handle().pipe(
          // This catch MUST stay before completion. A thrown handler is still
          // ambiguous at this generic boundary: its database effect may have
          // committed before audit/serialization/downstream work threw. Promote
          // the durable claim instead of deleting it and authorizing a retry.
          // A completion-write failure happens downstream and likewise keeps
          // the PENDING claim intact.
          catchError((err: unknown) =>
            from(
              this.settleHandlerError(
                storageKey,
                requestFingerprint,
                principalFingerprint,
                err,
              ),
            ).pipe(switchMap(() => throwError(() => err))),
          ),
          // INV-CONC-002: AWAIT the completion write before the response is
          // released. Un-awaited, it is dropped whenever the serverless
          // instance freezes after responding, and the mutation then looks
          // un-executed to the next retry.
          concatMap((response: unknown) =>
            from(
              this.complete(
                storageKey,
                requestFingerprint,
                principalFingerprint,
                response,
              ),
            ).pipe(map(() => response)),
          ),
        );
      }),
    );
  }

  /**
   * Settle our own reservation after the handler threw. Only a ProvenNoEffect
   * marker, which the endpoint throws when its transaction is proven rolled
   * back, releases the key. If that release cannot be written, the claim is
   * promoted to INDETERMINATE instead (fail closed). Every other error is
   * ambiguous and is promoted to INDETERMINATE.
   */
  private async settleHandlerError(
    storageKey: string,
    requestFingerprint: string,
    principalFingerprint: string,
    err: unknown,
  ): Promise<void> {
    const pending = IdempotencyInterceptor.pending(
      requestFingerprint,
      principalFingerprint,
    );
    if (
      err instanceof ProvenNoEffectConflict &&
      (await this.releaseReservation(storageKey, pending))
    ) {
      return;
    }
    await this.markIndeterminate(
      storageKey,
      pending,
      IdempotencyInterceptor.indeterminate(
        requestFingerprint,
        principalFingerprint,
      ),
    );
  }

  /**
   * Delete the reservation this request still holds (conditional on it being
   * the exact PENDING claim) so the same key can execute again. Returns false
   * when the release did not happen.
   */
  private async releaseReservation(
    key: string,
    pending: Prisma.InputJsonValue,
  ): Promise<boolean> {
    try {
      const result = await this.prisma.idempotency_keys.deleteMany({
        where: { key, response: { equals: pending } },
      });
      return result.count === 1;
    } catch {
      this.logger.warn('Idempotency reservation release failed');
      return false;
    }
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
    // Keep this physical key byte-for-byte compatible with v1. Actor and
    // mutable authorization scope belong in the response envelope: putting
    // them here would hide live pre-deploy rows and reopen their effects.
    const ns = tenantId ?? IdempotencyInterceptor.NO_TENANT;
    return `${ns}:${method}:${path}:${clientKey}`;
  }

  /** INV-CONC-008: bind replay to the actor and authorization scope in force. */
  private static principalFingerprint(request: IdempotencyRequest): string {
    const sorted = (values: readonly string[] | undefined) =>
      [...(values ?? [])].sort();
    const sortedRows = (
      rows:
        Array<{ role?: string; organization_id?: string | null }> | undefined,
    ) =>
      (rows ?? [])
        .map((row) => ({
          role: row.role ?? null,
          organizationId: row.organization_id ?? null,
        }))
        .sort((a, b) =>
          `${a.role ?? ''}\u0000${a.organizationId ?? ''}`.localeCompare(
            `${b.role ?? ''}\u0000${b.organizationId ?? ''}`,
          ),
        );
    return idempotencyFingerprint('brightpath-idempotency-principal-v1', {
      sub: request.user?.sub ?? request.user?.userId ?? null,
      actorSub: request.user?.actorSub ?? null,
      impersonationSessionId: request.user?.impersonationSessionId ?? null,
      userRoles: sorted(request.userRoles),
      authorizedRoles: sorted(request.authorizedRoles),
      organizationScope: {
        tenantWide: request.organizationScope?.tenantWide === true,
        organizationIds: sorted(request.organizationScope?.organizationIds),
      },
      roleRows: sortedRows(request.roleRows),
      authorizedRoleRows: sortedRows(request.authorizedRoleRows),
    });
  }

  private static pending(
    requestFingerprint: string,
    principalFingerprint: string,
  ): IdempotencyEnvelope {
    return {
      __idempotencyVersion: 2,
      __idempotencyPending: true,
      requestFingerprint,
      principalFingerprint,
    };
  }

  private static indeterminate(
    requestFingerprint: string,
    principalFingerprint: string,
  ): IdempotencyEnvelope {
    return {
      __idempotencyVersion: 2,
      __idempotencyIndeterminate: true,
      requestFingerprint,
      principalFingerprint,
    };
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
    requestFingerprint: string,
    principalFingerprint: string,
  ): Promise<{
    state:
      | 'reserved'
      | 'completed'
      | 'in_progress'
      | 'indeterminate'
      | 'request_mismatch'
      | 'legacy_unbound';
    response?: unknown;
  }> {
    const now = Date.now();
    const pendingExpiry = new Date(now + IdempotencyInterceptor.PENDING_TTL_MS);
    const pending = IdempotencyInterceptor.pending(
      requestFingerprint,
      principalFingerprint,
    );
    if (
      await this.tryCreateReservation(
        key,
        tenantId,
        method,
        path,
        pendingExpiry,
        pending,
      )
    ) {
      return { state: 'reserved' };
    }

    // Key already exists — inspect it.
    try {
      // One retry is enough for the loser of an expired-row CAS to observe the
      // winner's PENDING marker. A third inspection covers simultaneous row
      // maintenance without ever authorizing blindly.
      for (let inspection = 0; inspection < 3; inspection += 1) {
        const row = await this.prisma.idempotency_keys.findFirst({
          where: { key },
          select: { response: true, expires_at: true },
        });
        if (!row) {
          // Vanished between the failed insert and this read. Re-run the atomic
          // INSERT; an unconditional UPDATE here used to let two callers both
          // believe they owned a disappeared/expired row.
          if (
            await this.tryCreateReservation(
              key,
              tenantId,
              method,
              path,
              pendingExpiry,
              pending,
            )
          ) {
            return { state: 'reserved' };
          }
          continue;
        }
        const resp = row.response as Partial<IdempotencyEnvelope> | null;
        const lapsed = !!row.expires_at && row.expires_at.getTime() <= now;
        const versioned = resp?.__idempotencyVersion === 2;
        const boundToRequest =
          versioned &&
          resp.requestFingerprint === requestFingerprint &&
          resp.principalFingerprint === principalFingerprint;

        if (resp?.__idempotencyIndeterminate === true) {
          if (versioned && !boundToRequest) {
            return { state: 'request_mismatch' };
          }
          return { state: 'indeterminate' };
        }
        if (resp?.__idempotencyPending === true) {
          if (versioned && !boundToRequest) {
            return { state: 'request_mismatch' };
          }
          // INV-CONC-002: a lapsed reservation has an ambiguous outcome. Mark
          // even a legacy marker indeterminate; it is never safe to take over.
          if (lapsed) {
            await this.markIndeterminate(
              key,
              row.response,
              versioned
                ? IdempotencyInterceptor.indeterminate(
                    requestFingerprint,
                    principalFingerprint,
                  )
                : { __idempotencyIndeterminate: true },
            );
            return { state: 'indeterminate' };
          }
          if (!versioned) return { state: 'legacy_unbound' };
          return { state: 'in_progress' };
        }
        if (lapsed) {
          // Compare-and-set the exact prior completed value AND expiry. Without
          // this predicate two concurrent readers both returned `reserved` and
          // executed after the same expired row.
          const won = await this.takeOverCompleted(
            key,
            tenantId,
            method,
            path,
            pendingExpiry,
            pending,
            row.response,
            row.expires_at,
          );
          if (won) return { state: 'reserved' };
          continue;
        }
        if (!versioned || resp?.__idempotencyCompleted !== true) {
          return { state: 'legacy_unbound' };
        }
        if (!boundToRequest) return { state: 'request_mismatch' };
        return {
          state: 'completed',
          response:
            resp.responseWasUndefined === true ? undefined : resp.response,
        };
      }
      throw this.storageUnavailable();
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

  private async tryCreateReservation(
    key: string,
    tenantId: string | undefined,
    method: string,
    path: string,
    pendingExpiry: Date,
    pending: IdempotencyEnvelope,
  ): Promise<boolean> {
    try {
      await this.prisma.idempotency_keys.create({
        data: {
          key,
          tenant_id: tenantId ?? null,
          method,
          path,
          response: pending,
          status_code: 102,
          expires_at: pendingExpiry,
        },
      });
      return true;
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') return false;
      this.logger.warn('Idempotency reservation write failed');
      throw this.storageUnavailable();
    }
  }

  /** Atomically take over one exact expired COMPLETED row. */
  private async takeOverCompleted(
    key: string,
    tenantId: string | undefined,
    method: string,
    path: string,
    pendingExpiry: Date,
    pending: IdempotencyEnvelope,
    priorResponse: Prisma.JsonValue | null,
    priorExpiry: Date,
  ): Promise<boolean> {
    const result = await this.prisma.idempotency_keys.updateMany({
      where: {
        key,
        expires_at: priorExpiry,
        response: {
          equals:
            priorResponse === null
              ? Prisma.DbNull
              : (priorResponse as Prisma.InputJsonValue),
        },
      },
      data: {
        tenant_id: tenantId ?? null,
        method,
        path,
        response: pending,
        status_code: 102,
        expires_at: pendingExpiry,
      },
    });
    return result.count === 1;
  }

  /**
   * Promote a lapsed reservation to the INDETERMINATE marker and hold it for
   * the full dedup horizon, so the expired-row reaper does not delete it and
   * hand the next retry a clean slate. Conditional on the row still being
   * PENDING so a concurrent completion is never clobbered. Best-effort: if the
   * write fails the caller still refuses this request (fail closed).
   */
  private async markIndeterminate(
    key: string,
    pending: Prisma.JsonValue | Prisma.InputJsonValue | null,
    indeterminate: Prisma.InputJsonValue,
  ): Promise<void> {
    try {
      await this.prisma.idempotency_keys.updateMany({
        where: {
          key,
          response: {
            equals: pending === null ? Prisma.DbNull : pending,
          },
        },
        data: {
          response: indeterminate,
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
  private async complete(
    key: string,
    requestFingerprint: string,
    principalFingerprint: string,
    response: unknown,
  ): Promise<void> {
    const jsonResponse = {
      __idempotencyVersion: 2,
      __idempotencyCompleted: true,
      requestFingerprint,
      principalFingerprint,
      response: response === undefined ? null : response,
      ...(response === undefined ? { responseWasUndefined: true } : {}),
    } as Prisma.InputJsonValue;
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
}
