import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  ConflictException,
  Logger,
  ServiceUnavailableException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { Observable, from, of, throwError } from 'rxjs';
import { catchError, concatMap, map, switchMap } from 'rxjs/operators';
import { PrismaService } from '../../prisma/prisma.service';
import { idempotencyFingerprint } from '../idempotency-fingerprint.helper';
import { semanticRequestInput } from './idempotency-effect-digest.helper';
import { isProvenNoEffect } from '../errors/proven-no-effect-conflict.exception';
import { SKIP_IDEMPOTENCY_KEY } from '../skip-idempotency.decorator';
import {
  DURABLE_MUTATION_KEY,
  type DurableMutationContract,
} from '../durable-process/durable-mutation.decorator';
import {
  horizonDates,
  type IdempotencyHorizon,
  resolveIdempotencyHorizon,
  staleIdempotencyKey,
} from './idempotency-window.helper';
import { WORKFLOW_TRANSITION_KEY } from '../decorators/workflow-transition.decorator';
import { PUBLISHED_WORKFLOW_CONTRACT } from '../workflow-contract/workflow-contract.registry';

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

const REPLAY_VIEW_KEY = 'idempotency:replay-view';

/**
 * What a cache hit answers for a route whose stored response can stop being
 * readable after it was stored (INV-CONC-002 still holds: the stored row and
 * the single effect are unchanged, only the answer is projected). A view that
 * throws fails the request; the stored body is never returned in its place.
 */
export type ReplayView = (
  prisma: PrismaService,
  tenantId: string | undefined,
  cached: unknown,
  /** The repeating request, after every guard of its route admitted it. */
  context?: ExecutionContext,
  /** The repeating request, after every guard of its route admitted it. */
  request: Request,
  /** The repeating request, after every guard of its route admitted it. */
  context?: ExecutionContext,
) => Promise<unknown>;

export const ReplayedThrough = (view: ReplayView) =>
  SetMetadata(REPLAY_VIEW_KEY, view);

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
 *    to an INDETERMINATE marker held for the admitted replay horizon and every
 *    retry is refused with 409 — fail closed, because the outcome is genuinely
 *    unknown and inventing "it did not run" is the defect.
 *
 * BPB-API-REPLAY FR-008 (O-56-1): the horizon is the NAMED admitted replay
 * window, never a constant (see idempotency-window.helper.ts). expires_at is
 * the replay lease (last use + window); retain_until is the identity retention
 * (last use + retention, strictly beyond the window) that the reaper honours.
 * An unadmitted configuration fails closed before any reservation. A COMPLETED
 * row past its window is no longer taken over (that was a silent second
 * effect): the old key is refused with IDEMPOTENCY.REQUEST.STALE.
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
    // Feature 15 FR-016: a declared durable mutation also binds the key to its
    // catalogue_operation_id. Routes without the declaration keep the exact v2
    // digest so live rows written before this change still match.
    const contract = this.reflector.get<DurableMutationContract | undefined>(
      DURABLE_MUTATION_KEY,
      context.getHandler(),
    );
    // INV-CONC-008: one client key denotes one actor/scope/request effect.
    // Feature 40 FR-008: a body `confirmed_effect_digest` is folded in as its
    // own facet, so the same key with another confirmed digest is a
    // request mismatch (409), never a replay. Bodies without it keep the
    // pre-existing input byte-for-byte (see idempotency-effect-digest.helper).
    const requestFingerprint = idempotencyFingerprint(
      'brightpath-idempotency-request-v2',
      // Headers, cookies, IP, user-agent and tracing data are deliberately
      // excluded: they are transport metadata, not mutation inputs. The
      // authenticated principal/scope is bound separately in the envelope.
      {
        ...semanticRequestInput(
          request.body as unknown,
          request.query,
          request.params,
        ),
        ...(contract
          ? { catalogueOperationId: contract.catalogueOperationId }
          : {}),
        // Feature 94: a bound transition binds replay to the contract digest,
        // so a replay after a contract revision is a conflict, not a replay.
        ...this.workflowBinding(context),
      },
    );
    const storageKey = IdempotencyInterceptor.storageKey(
      tenantId,
      method,
      path,
      key,
    );

    // FR-008: resolved per request from the named configuration; an
    // unadmitted window rejects here, before any row is written.
    let horizon: IdempotencyHorizon;
    return from(
      (async () => {
        horizon = resolveIdempotencyHorizon(process.env);
        return this.reserve(
          storageKey,
          tenantId,
          method,
          path,
          requestFingerprint,
          principalFingerprint,
          horizon,
        );
      })(),
    ).pipe(
      switchMap((res) => {
        if (res.state === 'stale') throw staleIdempotencyKey();
        if (res.state === 'completed') {
          this.logger.debug(`Idempotency cache hit: ${storageKey}`);
          return this.replay(context, tenantId, res.response);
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
                tenantId,
                requestFingerprint,
                principalFingerprint,
                err,
                horizon,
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
                tenantId,
                requestFingerprint,
                principalFingerprint,
                response,
                horizon,
              ),
            ).pipe(map(() => response)),
          ),
        );
      }),
    );
  }

  /** The stored response as this route may answer it now. */
  private replay(
    context: ExecutionContext,
    tenantId: string | undefined,
    stored: unknown,
  ): Observable<unknown> {
    const view = this.reflector.get<ReplayView | undefined>(
      REPLAY_VIEW_KEY,
      context.getHandler(),
    );
    const readable = view
      ? from(view(this.prisma, tenantId, stored, context))
      : of(stored);
    // The handler's first result may declare replay provenance. This cache hit
    // bypasses its domain replay branch (INV-MONEY-070).
    return readable.pipe(
      map((response) =>
        typeof response === 'object' &&
        response !== null &&
        'replayed' in response &&
        typeof response.replayed === 'boolean'
          ? { ...response, replayed: true }
          : response,
      ),
    );
  }

  /** Transition id and contract digest for a handler bound to the contract. */
  private workflowBinding(context: ExecutionContext): {
    workflow?: { transition: string; contractDigest: string };
  } {
    const transition = this.reflector.getAllAndOverride<string | undefined>(
      WORKFLOW_TRANSITION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (transition === undefined) return {};
    return {
      workflow: {
        transition,
        contractDigest: PUBLISHED_WORKFLOW_CONTRACT.digest,
      },
    };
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
    tenantId: string | undefined,
    requestFingerprint: string,
    principalFingerprint: string,
    err: unknown,
    horizon: IdempotencyHorizon,
  ): Promise<void> {
    const pending = IdempotencyInterceptor.pending(
      requestFingerprint,
      principalFingerprint,
    );
    if (
      isProvenNoEffect(err) &&
      (await this.releaseReservation(storageKey, tenantId, pending))
    ) {
      return;
    }
    await this.markIndeterminate(
      storageKey,
      tenantId,
      pending,
      IdempotencyInterceptor.indeterminate(
        requestFingerprint,
        principalFingerprint,
      ),
      horizon,
    );
  }

  /**
   * Delete the reservation this request still holds (conditional on it being
   * the exact PENDING claim) so the same key can execute again. Returns false
   * when the release did not happen.
   */
  private async releaseReservation(
    key: string,
    tenantId: string | undefined,
    pending: Prisma.InputJsonValue,
  ): Promise<boolean> {
    try {
      const result = await this.prisma.idempotency_keys.deleteMany({
        where: {
          key,
          tenant_id: tenantId ?? null,
          response: { equals: pending },
        },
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
   *  - 'reserved'      we won the atomic insert
   *  - 'completed'     a prior request already finished; return its response
   *  - 'stale'         a COMPLETED row is past its replay window; refused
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
    horizon: IdempotencyHorizon,
  ): Promise<{
    state:
      | 'reserved'
      | 'completed'
      | 'stale'
      | 'in_progress'
      | 'indeterminate'
      | 'request_mismatch'
      | 'legacy_unbound';
    response?: unknown;
  }> {
    const now = Date.now();
    const dates = horizonDates(horizon, now);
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
        dates,
        pending,
      )
    ) {
      return { state: 'reserved' };
    }

    // Key already exists — inspect it.
    try {
      // Re-inspect only when the row vanished between the failed insert and
      // the read (row maintenance); never authorize blindly.
      for (let inspection = 0; inspection < 3; inspection += 1) {
        const row = await this.prisma.idempotency_keys.findFirst({
          where: { key, tenant_id: tenantId ?? null },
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
              dates,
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
              tenantId,
              row.response,
              versioned
                ? IdempotencyInterceptor.indeterminate(
                    requestFingerprint,
                    principalFingerprint,
                  )
                : { __idempotencyIndeterminate: true },
              horizon,
            );
            return { state: 'indeterminate' };
          }
          if (!versioned) return { state: 'legacy_unbound' };
          return { state: 'in_progress' };
        }
        if (lapsed) {
          // FR-008: past its replay window but still retained (retain_until is
          // strictly later). Taking it over re-ran the mutation; the old key
          // is refused and needs a fresh key. Never a second effect.
          if (versioned && !boundToRequest) {
            return { state: 'request_mismatch' };
          }
          return { state: 'stale' };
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
    dates: { expiresAt: Date; retainUntil: Date },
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
          expires_at: dates.expiresAt,
          retain_until: dates.retainUntil,
        },
      });
      return true;
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') return false;
      this.logger.warn('Idempotency reservation write failed');
      throw this.storageUnavailable();
    }
  }

  /**
   * Promote a lapsed reservation to the INDETERMINATE marker and hold it for
   * the admitted window and retention, so the reaper does not delete it and
   * hand the next retry a clean slate. Conditional on the row still being
   * PENDING so a concurrent completion is never clobbered. Best-effort: if the
   * write fails the caller still refuses this request (fail closed).
   */
  private async markIndeterminate(
    key: string,
    tenantId: string | undefined,
    pending: Prisma.JsonValue | Prisma.InputJsonValue | null,
    indeterminate: Prisma.InputJsonValue,
    horizon: IdempotencyHorizon,
  ): Promise<void> {
    const dates = horizonDates(horizon);
    try {
      await this.prisma.idempotency_keys.updateMany({
        where: {
          key,
          tenant_id: tenantId ?? null,
          response: {
            equals: pending === null ? Prisma.DbNull : pending,
          },
        },
        data: {
          response: indeterminate,
          status_code: 409,
          expires_at: dates.expiresAt,
          retain_until: dates.retainUntil,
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
    tenantId: string | undefined,
    requestFingerprint: string,
    principalFingerprint: string,
    response: unknown,
    horizon: IdempotencyHorizon,
  ): Promise<void> {
    // FR-008: last use is the completion; the lease and retention run from it.
    const dates = horizonDates(horizon);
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
        where: { key, tenant_id: tenantId ?? null },
        data: {
          response: jsonResponse,
          status_code: 200,
          expires_at: dates.expiresAt,
          retain_until: dates.retainUntil,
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
