import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { hkdfSync, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  hasWebNativeCredentialGrant,
  WEB_NATIVE_CREDENTIAL_OPERATIONS,
} from '../common/capabilities/web-native-credentials.capabilities';
import {
  BffConfigError,
  loadBffConfig,
  resolveBffKeyVersions,
} from './bff-config.helper';
import type { BffHttpPolicy } from './bff-http-policy.helper';
import { BffSessionCrypto } from './bff-session-crypto.helper';
import { BffSessionStore } from './bff-session.store';
import type { BffWebSessionRuntime } from './bff-web-session.runtime';
import {
  ALL_SESSIONS_REVOKED_TOKEN,
  revokeAllUserSessions,
} from './session-tracking.helper';
import { revokeAllBffSessionsInTransaction } from './web-credentials/bff-revocation.helper';
import {
  ownerFact,
  recordNativeCustodyRefusal,
} from './native-custody-audit.helper';
import { recordNativeSessionEnds } from './native-custody-session-end.helper';
import {
  SESSION_FACTS_PAGE_LIMIT,
  securityActorListDecision,
  sessionRevokeRef,
  toSessionFacts,
  type SessionFact,
  type SessionSourceRow,
} from './web-credentials/session-facts.helper';
import {
  resolveCeremonyContext,
  type CeremonyContext,
  type CeremonyContextDeps,
} from './web-ceremonies/ceremony-context.helper';

/**
 * Feature 42 FR-011 / FR-015 / FR-018 / US-42.5 / US-42.7: the session list
 * and revoke API behind GET auth/web-session/sessions,
 * POST auth/web-session/sessions/:ref/revoke and
 * POST auth/web-session/sessions/revoke-all.
 *
 * Isolation: Prisma connects as service_role and bypasses RLS, so every read
 * and write below carries the caller's user_id AND tenant predicate
 * (bff_sessions: tenant-bound rows of the caller's tenant plus the caller's
 * identity-scope rows; user_sessions: tenant_id = caller tenant). The only
 * identity-scoped table touched is bff_session_principals (keyed by user_id,
 * no tenant column by design: the principal epoch is identity-wide).
 *
 * The response is SessionFact only (session-facts.helper): opaque revoke
 * reference, surface, coarse device class, hour-truncated times, current flag.
 * The opaque reference is resolved ONLY among the caller's own rows, so a
 * foreign, malformed or stale reference answers 404.
 *
 * Revocation is a durable terminal transition: BFF rows move to REVOKED under
 * the principal row lock, which bff_finish_refresh also takes, so a racing
 * refresh finds state <> REFRESHING (or a bumped epoch) and loses (fenced
 * generation). Device rows move to is_active=false, which isSessionRevoked
 * observes at the next protected Bearer boundary on every instance.
 */

/** Explicit off-by-default switch for BP-SESSION-LIST-001 (P3, not in V1). */
export const SESSION_LIST_SWITCH = 'BFF_SESSION_LIST_ENABLED';
export const SESSION_LIST_DEFAULT_LIMIT = 25;
/** Explicit bound on rows read per source (portal and device) per request. */
export const SESSION_SOURCE_SCAN_LIMIT = 200;
const CURSOR_PREFIX = 'v1.';
const REF_KEY_INFO = 'bp.session-ref.key.v1';

/** Injection token. Null unless BFF_WEB_SESSION_ENABLED=true. */
export const WEB_NATIVE_CREDENTIALS_RUNTIME = 'WEB_NATIVE_CREDENTIALS_RUNTIME';

type Env = Record<string, string | undefined>;

export function sessionListEnabled(env: Env): boolean {
  return env[SESSION_LIST_SWITCH] === 'true';
}

/**
 * Pre-effect refusal. Carries the proven-no-effect marker so the shared
 * IdempotencyInterceptor releases the reservation (nothing was written).
 */
export class WebNativeCredentialsRefusal extends DomainException {
  readonly provenNoEffect = true as const;
}

const refuse = (code: ErrorCode, message: string) =>
  new WebNativeCredentialsRefusal(code, message);
export const sessionOperationDisabled = () =>
  refuse(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not available.',
  );
export const sessionRefNotFound = () =>
  refuse(ErrorCode.AUTH_SESSION_REF_NOT_FOUND, 'Session not found.');
export const sessionScopeRequired = () =>
  refuse(
    ErrorCode.AUTH_SESSION_SCOPE_REQUIRED,
    'Select a school before managing sessions.',
  );
export const sessionListReasonRequired = () =>
  refuse(ErrorCode.AUTH_SESSION_LIST_REASON_REQUIRED, 'A reason is required.');
export const sessionIntentRequired = () =>
  refuse(
    ErrorCode.AUTH_SESSION_INTENT_REQUIRED,
    'An Idempotency-Key header and intent_id are required.',
  );
export const sessionCursorInvalid = () =>
  refuse(ErrorCode.AUTH_SESSION_CURSOR_INVALID, 'Invalid pagination cursor.');
/** 503 raised inside the effect transaction (rolls it back). Not marked no-effect. */
export const sessionRevocationUnavailable = () =>
  new DomainException(
    ErrorCode.AUTH_SESSION_REVOCATION_UNAVAILABLE,
    'Session management is temporarily unavailable.',
  );

/** The caller as the BFF intake resolved it on this request. */
export interface WebNativeCaller extends CeremonyContext {
  /** Provider session id of the current portal session (device-row twin). */
  readonly providerSessionId: string | null;
}

export interface WebNativeListInput {
  readonly cursor?: string;
  readonly limit?: number;
  readonly targetUserId?: string;
  readonly reason?: string;
}

export interface WebNativeRevokeOutcome {
  readonly status: 'REVOKED';
  readonly current_included: boolean;
}

interface OwnRow extends SessionSourceRow {
  readonly live: boolean;
}

type Tx = Prisma.TransactionClient;
type Db = Pick<
  PrismaService,
  | '$transaction'
  | '$queryRaw'
  | '$executeRaw'
  | 'bff_sessions'
  | 'bff_session_principals'
  | 'user_sessions'
  | 'profiles'
  | 'audit_logs'
>;

export class WebNativeSessionService {
  private readonly logger = new Logger('WebNativeSessions');

  constructor(
    private readonly db: Db,
    private readonly refKey: Buffer,
    private readonly idleMs: number,
  ) {}

  // ----------------------------------------------------------------- list

  async list(
    caller: WebNativeCaller,
    callerRole: string,
    input: WebNativeListInput,
  ): Promise<{ items: SessionFact[]; next_cursor: string | null }> {
    const tenantId = requireTenant(caller);
    const limit = clampLimit(input.limit);
    if (
      input.targetUserId !== undefined &&
      input.targetUserId !== caller.userId
    ) {
      return this.listOtherPrincipal(
        caller,
        tenantId,
        callerRole,
        input,
        limit,
      );
    }
    // Self listing needs no reason; a supplied one is ignored, never stored.
    const rows = await this.ownRows(
      this.db as unknown as Tx,
      caller.userId,
      tenantId,
      caller,
      false,
    );
    return this.page(
      caller.userId,
      rows,
      caller.sessionId,
      input.cursor,
      limit,
    );
  }

  private async listOtherPrincipal(
    caller: WebNativeCaller,
    tenantId: string,
    callerRole: string,
    input: WebNativeListInput,
    limit: number,
  ) {
    const targetUserId = input.targetUserId as string;
    const target = await this.db.profiles.findFirst({
      where: { id: targetUserId, tenant_id: tenantId },
      select: { id: true, tenant_id: true },
    });
    // INV-TENANCY-012: the target's tenant must be carried honestly; a
    // missing (null) tenant is refused by the decision, never coerced to ''.
    const targetTenantId = target?.tenant_id ?? null;
    const decision = securityActorListDecision({
      actorTenantId: tenantId,
      targetTenantId,
      hasScopeCapability:
        target !== null &&
        hasWebNativeCredentialGrant(
          [callerRole],
          WEB_NATIVE_CREDENTIAL_OPERATIONS.SESSION_LIST_OTHER_PRINCIPAL,
        ),
      reason: input.reason,
    });
    if (decision !== 'ALLOW') {
      // Opaque denial log: no actor, target or tenant identifier.
      this.logger.warn(
        `session list of another principal denied (${decision})`,
      );
      if (decision === 'DENY_REASON') throw sessionListReasonRequired();
      throw sessionRefNotFound();
    }
    // ALLOW is unreachable while the grant table is empty; when an owner grant
    // exists, the read and its audit row commit in one transaction.
    return this.db.$transaction(async (tx) => {
      const rows = await this.ownRows(tx, targetUserId, tenantId, null, false);
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: caller.userId,
          action: 'SESSION_LIST_OTHER_PRINCIPAL',
          resource_type: 'user_session',
          resource_id: targetUserId,
          changes: {
            reason: (input.reason ?? '').trim(),
          },
          status: 'SUCCESS',
        },
      });
      return this.page(targetUserId, rows, null, input.cursor, limit);
    });
  }

  private page(
    principalId: string,
    rows: readonly OwnRow[],
    currentSessionId: string | null,
    cursor: string | undefined,
    limit: number,
  ) {
    const live = rows.filter((r) => r.live);
    const facts = toSessionFactsUnbounded(
      this.refKey,
      principalId,
      live,
      currentSessionId,
    );
    let start = 0;
    if (cursor !== undefined) {
      if (!cursor.startsWith(CURSOR_PREFIX)) throw sessionCursorInvalid();
      const after = cursor.slice(CURSOR_PREFIX.length);
      const index = facts.findIndex((f) => sameRef(f.ref, after));
      if (index < 0) throw sessionCursorInvalid();
      start = index + 1;
    }
    const items = facts.slice(start, start + limit);
    const more = start + limit < facts.length;
    return {
      items,
      next_cursor:
        more && items.length > 0
          ? `${CURSOR_PREFIX}${items[items.length - 1].ref}`
          : null,
    };
  }

  /**
   * The caller's own rows of both surfaces, newest first, each source bounded
   * by SESSION_SOURCE_SCAN_LIMIT. `withTerminal` adds recently ended rows so a
   * replayed revoke of an already revoked reference returns the same outcome.
   */
  private async ownRows(
    db: Tx,
    userId: string,
    tenantId: string,
    caller: WebNativeCaller | null,
    withTerminal: boolean,
  ): Promise<OwnRow[]> {
    const now = new Date();
    const principal = await db.bff_session_principals.findUnique({
      where: { user_id: userId },
      select: { epoch: true },
    });
    const bff = principal
      ? await db.bff_sessions.findMany({
          where: {
            user_id: userId,
            OR: [
              { scope: 'tenant', tenant_id: tenantId },
              { scope: 'identity' },
            ],
            ...(withTerminal
              ? {}
              : {
                  state: { in: ['ACTIVE', 'REFRESHING'] },
                  principal_epoch: principal.epoch,
                  idle_expires_at: { gt: now },
                  absolute_expires_at: { gt: now },
                }),
          },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: SESSION_SOURCE_SCAN_LIMIT,
          select: {
            id: true,
            state: true,
            principal_epoch: true,
            created_at: true,
            idle_expires_at: true,
            absolute_expires_at: true,
          },
        })
      : [];
    const devices = await db.user_sessions.findMany({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        NOT: { session_token: { startsWith: ALL_SESSIONS_REVOKED_TOKEN } },
        ...(withTerminal ? {} : { is_active: true, ended_at: null }),
      },
      orderBy: [{ started_at: 'desc' }, { id: 'desc' }],
      take: SESSION_SOURCE_SCAN_LIMIT,
      select: {
        id: true,
        session_token: true,
        user_agent: true,
        started_at: true,
        last_active_at: true,
        is_active: true,
        ended_at: true,
      },
    });
    const portalRows: OwnRow[] = bff.map((row) => ({
      id: row.id,
      surface: 'PORTAL' as const,
      userAgent: null,
      startedAt: row.created_at,
      lastActiveAt: new Date(
        Math.max(
          row.created_at.getTime(),
          row.idle_expires_at.getTime() - this.idleMs,
        ),
      ),
      live:
        (row.state === 'ACTIVE' || row.state === 'REFRESHING') &&
        row.principal_epoch === principal?.epoch &&
        row.idle_expires_at > now &&
        row.absolute_expires_at > now,
    }));
    const deviceRows: OwnRow[] = devices
      // The current portal session's provider session is already listed as
      // the PORTAL row; its device-row twin is not listed twice.
      .filter(
        (row) =>
          !caller?.providerSessionId ||
          row.session_token !== caller.providerSessionId,
      )
      .map((row) => ({
        id: row.id,
        surface: 'DEVICE' as const,
        userAgent: row.user_agent,
        startedAt: row.started_at,
        lastActiveAt: row.last_active_at,
        live: row.is_active === true && row.ended_at === null,
      }));
    return [...portalRows, ...deviceRows].sort(compareRows);
  }

  // --------------------------------------------------------------- revoke

  async revokeOne(
    caller: WebNativeCaller,
    ref: string,
  ): Promise<WebNativeRevokeOutcome> {
    const tenantId = requireTenant(caller);
    const rows = await this.ownRows(
      this.db as unknown as Tx,
      caller.userId,
      tenantId,
      caller,
      true,
    );
    const target = resolveRef(this.refKey, caller.userId, rows, ref);
    if (!target) {
      this.logger.warn(
        'session revoke reference did not resolve in caller scope',
      );
      // ADR-012 F18: the refusal is recorded without the presented reference.
      await recordNativeCustodyRefusal(
        this.db,
        ownerFact('REJECTED', tenantId, caller.userId, null),
      );
      throw sessionRefNotFound();
    }
    const current =
      target.surface === 'PORTAL' && target.id === caller.sessionId;
    // Revocation is terminal: an already ended row returns the same outcome
    // (replay after success, or a race with expiry) without a new effect.
    if (!target.live) return { status: 'REVOKED', current_included: false };
    await this.db.$transaction(async (tx) => {
      if (target.surface === 'PORTAL') {
        await revokePortalSession(tx, caller.userId, tenantId, target.id);
      } else {
        const now = new Date();
        const ended = await tx.user_sessions.updateMany({
          where: {
            id: target.id,
            user_id: caller.userId,
            tenant_id: tenantId,
            is_active: true,
          },
          data: { is_active: false, ended_at: now, updated_at: now },
        });
        // ADR-012 F18 / INV-SEC-088: one custody row, in this transaction,
        // only when this request ended the device session (a lost race is a
        // replay: no row) AND the row is native-bound; a portal-only device
        // row is not native custody and gets none.
        if (ended.count === 1)
          await recordNativeSessionEnds(tx, {
            userId: caller.userId,
            tenantId,
            sessionIds: [target.id],
            endedAt: now,
            actor: 'SESSION_OWNER',
          });
      }
      await audit(tx, caller, tenantId, 'SESSION_REVOKED', {
        surface: target.surface,
        current,
      });
    });
    return { status: 'REVOKED', current_included: current };
  }

  /**
   * Revoke every session of the caller: device rows of the tenant plus the
   * tenant cutoff marker (revokeAllUserSessions), then the identity-wide BFF
   * epoch bump (bff_revoke_all) so every portal session, including one racing
   * a refresh on another instance, is fenced. One transaction: a failure in
   * either half rolls both back. The current session is always included.
   */
  async revokeAll(caller: WebNativeCaller): Promise<WebNativeRevokeOutcome> {
    const tenantId = requireTenant(caller);
    await this.db.$transaction(async (tx) => {
      await revokeAllUserSessions(tx, caller.userId, {
        tenantId,
        transactionClient: true,
        custodyActor: 'SESSION_OWNER',
      });
      const outcome = await revokeAllBffSessionsInTransaction(
        tx,
        caller.userId,
      );
      // The caller holds a live BFF session, so storage must be installed and
      // a principal row must exist; anything else is not a revocation.
      if (outcome !== 'REVOKED') throw sessionRevocationUnavailable();
      await audit(tx, caller, tenantId, 'SESSION_REVOKE_ALL', {
        current: true,
      });
    });
    return { status: 'REVOKED', current_included: true };
  }
}

// ----------------------------------------------------------------- helpers

async function revokePortalSession(
  tx: Tx,
  userId: string,
  tenantId: string,
  sessionId: string,
): Promise<void> {
  // Same lock bff_claim_refresh / bff_finish_refresh take: the refresh either
  // committed before us (we revoke its successor row state) or finds REVOKED.
  await tx.$queryRaw(
    Prisma.sql`SELECT epoch FROM public.bff_session_principals WHERE user_id = ${userId}::uuid FOR UPDATE`,
  );
  await tx.$executeRaw(Prisma.sql`
    WITH revoked AS (
      UPDATE public.bff_sessions
         SET state = 'REVOKED', credential_envelope = NULL, refresh_attempt = NULL,
             refresh_deadline = NULL, terminal_at = clock_timestamp()
       WHERE id = ${sessionId}::uuid
         AND user_id = ${userId}::uuid
         AND state IN ('ACTIVE', 'REFRESHING')
         AND ((scope = 'tenant' AND tenant_id = ${tenantId}::uuid) OR scope = 'identity')
      RETURNING id, user_id
    )
    INSERT INTO public.bff_session_events(user_id, session_id, kind)
    SELECT user_id, id, 'REVOKED' FROM revoked`);
}

async function audit(
  tx: Tx,
  caller: WebNativeCaller,
  tenantId: string,
  action: 'SESSION_REVOKED' | 'SESSION_REVOKE_ALL',
  changes: Record<string, string | boolean>,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: caller.userId,
      action,
      resource_type: 'user_session',
      resource_id: null,
      changes: changes,
      status: 'SUCCESS',
    },
  });
}

function requireTenant(caller: WebNativeCaller): string {
  // Identity-scope sessions run ceremonies only (Data Ownership & Isolation).
  if (!caller.tenantId) throw sessionScopeRequired();
  return caller.tenantId;
}

function clampLimit(limit: number | undefined): number {
  if (limit === undefined) return SESSION_LIST_DEFAULT_LIMIT;
  if (!Number.isInteger(limit) || limit < 1) return SESSION_LIST_DEFAULT_LIMIT;
  return Math.min(limit, SESSION_FACTS_PAGE_LIMIT);
}

function compareRows(a: OwnRow, b: OwnRow): number {
  const at = a.startedAt?.getTime() ?? -1;
  const bt = b.startedAt?.getTime() ?? -1;
  if (at !== bt) return bt - at;
  if (a.surface !== b.surface) return a.surface < b.surface ? -1 : 1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

/** toSessionFacts caps at one page of 100; the merged scan may be longer. */
function toSessionFactsUnbounded(
  key: Buffer,
  principalId: string,
  rows: readonly OwnRow[],
  currentSessionId: string | null,
): SessionFact[] {
  const out: SessionFact[] = [];
  for (let i = 0; i < rows.length; i += SESSION_FACTS_PAGE_LIMIT) {
    const chunk = rows.slice(i, i + SESSION_FACTS_PAGE_LIMIT);
    out.push(
      ...toSessionFacts(key, principalId, chunk, null).map((fact, j) => ({
        ...fact,
        current:
          currentSessionId !== null &&
          chunk[j].surface === 'PORTAL' &&
          chunk[j].id === currentSessionId,
      })),
    );
  }
  return out;
}

function sameRef(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function resolveRef(
  key: Buffer,
  principalId: string,
  rows: readonly OwnRow[],
  ref: string,
): OwnRow | null {
  if (!/^[A-Za-z0-9_-]{43}$/.test(ref)) return null;
  let found: OwnRow | null = null;
  for (const row of rows) {
    // Constant work per row; no early exit on a match.
    const candidate = sessionRevokeRef(key, principalId, row.surface, row.id);
    if (sameRef(candidate, ref) && found === null) found = row;
  }
  return found;
}

/** Derive the reference key from the active BFF handle key (never stored). */
export function deriveSessionRefKey(handleKey: Buffer): Buffer {
  return Buffer.from(
    hkdfSync('sha256', handleKey, Buffer.alloc(0), REF_KEY_INFO, 32),
  );
}

/** Resolve the exact current portal session and live principal of this request. */
export async function resolveWebNativeCaller(
  deps: CeremonyContextDeps,
  request: Request,
): Promise<WebNativeCaller> {
  const ctx = await resolveCeremonyContext(deps, request);
  const user = request.user as { sessionId?: unknown } | undefined;
  return {
    ...ctx,
    providerSessionId:
      typeof user?.sessionId === 'string' ? user.sessionId : null,
  };
}

/** Idempotency-Key header presence (the shared interceptor owns replay). */
export function requireIdempotencyKey(request: Request): void {
  const raw =
    request.headers['idempotency-key'] ?? request.headers['x-idempotency-key'];
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (typeof key !== 'string' || key.length < 8 || key.length > 255) {
    throw sessionIntentRequired();
  }
}

export interface WebNativeCredentialsRuntime {
  readonly policy: BffHttpPolicy;
  readonly context: CeremonyContextDeps;
  readonly sessions: WebNativeSessionService;
  /** BP-SESSION-LIST-001 switch: list and revoke-one only. */
  readonly listEnabled: boolean;
}

/**
 * Composes the session API on top of the BFF runtime. Null (routes answer
 * 404) whenever BFF_WEB_SESSION_ENABLED is off.
 */
export function createWebNativeCredentialsRuntime(
  env: Env,
  bff: BffWebSessionRuntime | null,
  prisma: PrismaService,
): WebNativeCredentialsRuntime | null {
  if (!bff) return null;
  const config = loadBffConfig(env);
  if (!config.keys) throw new BffConfigError(['BFF_WEB_SESSION_ENABLED']);
  const versions = resolveBffKeyVersions(config, env);
  const active = versions.find((v) => v.id === config.keys?.activeKeyId);
  if (!active) throw new BffConfigError(['BFF_SESSION_ACTIVE_KEY_ID']);
  const crypto = new BffSessionCrypto(config.keys.activeKeyId, versions);
  return {
    policy: bff.policy,
    context: {
      policy: bff.policy,
      store: new BffSessionStore(prisma, crypto),
      crypto,
    },
    sessions: new WebNativeSessionService(
      prisma,
      deriveSessionRefKey(active.handleKey),
      bff.idleMs,
    ),
    listEnabled: sessionListEnabled(env),
  };
}
