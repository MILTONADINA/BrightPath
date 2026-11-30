import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { SecurityService } from '../security/security.service';
import { Prisma } from '@prisma/client';
import { revokeBffSessionsForScope } from './web-credentials/bff-revocation.helper';
import {
  recordNativeSessionEnds,
  type NativeSessionEndActor,
} from './native-custody-session-end.helper';
import { PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS } from './supabase-token-verification.helper';

export const ALL_SESSIONS_REVOKED_TOKEN = '__brightpath_revoke_all__';

/**
 * The session a password change by its own signed-in user keeps (feature 05
 * decision 5: "users end other sessions by changing the password"). Both
 * identifiers come from the authenticated request, never from its body.
 */
export interface KeptSession {
  /** The provider `session_id` claim of the caller's verified token. */
  readonly sessionToken: string;
  /** The caller's BFF session, when the request came through the BFF. */
  readonly bffSessionId: string | null;
}

/**
 * Marker that one session survives the cutoffs written at the same instant
 * (ended_at). It starts with the logout-all sentinel, so every device list
 * that hides the sentinel hides it, and it is never a cutoff token itself.
 */
export function keptSessionToken(sessionToken: string): string {
  return `${ALL_SESSIONS_REVOKED_TOKEN}:kept:${sessionToken}`;
}

/** Tenant cutoffs need distinct natural keys under the per-session uniqueness invariant. */
export function allSessionsRevokedToken(tenantId?: string | null): string {
  return tenantId
    ? `${ALL_SESSIONS_REVOKED_TOKEN}:${tenantId}`
    : ALL_SESSIONS_REVOKED_TOKEN;
}

type SessionStore = Pick<PrismaService, 'user_sessions' | '$executeRaw'> &
  Partial<Pick<PrismaService, '$transaction'>>;

async function lockSessionKey(
  tx: Pick<PrismaService, '$executeRaw'>,
  userId: string,
  sessionToken: string,
): Promise<void> {
  await tx.$executeRaw(Prisma.sql`
    SELECT pg_advisory_xact_lock(
      hashtext('brightpath-user-session'),
      hashtext(${`${userId}:${sessionToken}`})
    )
  `);
}

/**
 * Device-session tracking for `public.user_sessions`.
 *
 * The table was READ-ONLY in practice: 14 read/update sites across 6 files and
 * NOT ONE insert anywhere in the repo. Consequences, all user-visible:
 *   - GET /security/sessions ("your active devices") was permanently empty, so
 *     nobody could see or revoke a session.
 *   - "sign out everywhere" (security-sessions/security-write) updated 0 rows.
 *   - the session-termination step of staff offboarding
 *     (staff-offboarding.helper) and user de-provisioning
 *     (users-deprovision.helper) was a no-op — those flows still revoke access
 *     through profiles.status, which SupabaseStrategy enforces, but the
 *     session half did nothing.
 *   - the lockout path's session termination did nothing.
 *
 * Supabase access tokens carry a required `session_id` claim — a UUID that
 * identifies the session and correlates with auth.sessions' primary key
 * (Supabase Auth "Access token (JWT) claims"). That is the natural key, so a
 * row here maps 1:1 to a real device session.
 */

/** Supabase's required `session_id` JWT claim, when present and well-formed. */
export function sessionIdFromPayload(
  payload: Record<string, unknown>,
): string | null {
  const raw = payload.session_id ?? payload.sid;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

/**
 * Feature 42 FR-016 (BP-SESSION-REVOKE-001): the earliest instant, in seconds,
 * at which this provider session is proven to exist. A cutoff compares this,
 * never `iat` alone: a refresh mints a fresh `iat` but carries the session's
 * original authentication methods with their provider timestamps (`amr`), so
 * an older session that refreshes after a cutoff would otherwise obtain a
 * token the cutoff does not refuse. The minimum of `iat` and every `amr`
 * timestamp is the session's authentication time. A token carrying neither
 * has no instant, which isSessionRevoked refuses under any cutoff.
 */
export function sessionAuthenticatedAtSeconds(payload: {
  iat?: unknown;
  amr?: unknown;
}): number | undefined {
  const instants: number[] = [];
  if (typeof payload.iat === 'number' && Number.isFinite(payload.iat))
    instants.push(payload.iat);
  if (Array.isArray(payload.amr)) {
    for (const entry of payload.amr) {
      const stamp: unknown =
        entry && typeof entry === 'object'
          ? (entry as { timestamp?: unknown }).timestamp
          : undefined;
      if (typeof stamp === 'number' && Number.isFinite(stamp))
        instants.push(stamp);
    }
  }
  return instants.length > 0 ? Math.min(...instants) : undefined;
}

/**
 * Feature 42 FR-015/FR-016 (R1, clock skew): a session authenticated at
 * `authenticatedAtMs` (provider clock) is cut off by a cutoff written at
 * `cutoffMs` (backend clock) when it signed in at or before the cutoff plus
 * the provider clock tolerance. The tolerance is the one the backend applies
 * when it verifies provider tokens (PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS),
 * never a second number. Within the tolerance the decision is fail-closed: a
 * session that signed in just AFTER the cutoff but inside the tolerance is
 * refused once and its user signs in again.
 */
export function sessionAuthenticatedAtOrBeforeCutoff(
  authenticatedAtMs: number,
  cutoffMs: number,
  toleranceSeconds: number = PROVIDER_TOKEN_CLOCK_TOLERANCE_SECONDS,
): boolean {
  if (!Number.isFinite(toleranceSeconds) || toleranceSeconds < 0) return true;
  return authenticatedAtMs <= cutoffMs + toleranceSeconds * 1000;
}

/** `exp` is seconds since epoch; user_sessions.expires_at is NOT NULL. */
function expiryFromPayload(payload: Record<string, unknown>): Date {
  const exp = payload.exp;
  if (typeof exp === 'number' && Number.isFinite(exp)) {
    return new Date(exp * 1000);
  }
  // Supabase access tokens are short-lived; an hour is a safe upper bound for a
  // token whose exp we could not read, and the row is refreshed on next login.
  return new Date(Date.now() + 60 * 60 * 1000);
}

/**
 * Record (or refresh) the caller's device session.
 *
 * Called from the self-service login hook, which the portal invokes once after
 * every successful sign-in. Best-effort: never throw, because failing to write
 * an audit/telemetry row must not block a user from signing in.
 */
export async function recordUserSession(
  prisma: PrismaService,
  logger: Logger,
  args: {
    userId: string;
    tenantId: string | null;
    payload: Record<string, unknown>;
    ip: string | null;
    userAgent: string | null;
  },
): Promise<void> {
  const sessionId = sessionIdFromPayload(args.payload);
  if (!sessionId) return;

  try {
    const write = async (tx: SessionStore) => {
      await lockSessionKey(tx, args.userId, sessionId);
      // Applied-schema fallback: update-then-insert under the DB lock. This
      // never names the pending compound unique and never reactivates a
      // terminal row.
      const refreshed = await tx.user_sessions.updateMany({
        where: { user_id: args.userId, session_token: sessionId },
        data: {
          last_active_at: new Date(),
          expires_at: expiryFromPayload(args.payload),
          ip_address: args.ip,
          user_agent: args.userAgent,
          updated_at: new Date(),
        },
      });
      if (refreshed.count > 0) return;
      await tx.user_sessions.create({
        data: {
          user_id: args.userId,
          tenant_id: args.tenantId,
          session_token: sessionId,
          ip_address: args.ip,
          user_agent: args.userAgent,
          expires_at: expiryFromPayload(args.payload),
          is_active: true,
        },
      });
    };
    await prisma.$transaction((tx) => write(tx as SessionStore));
  } catch (error) {
    logger.warn(
      `Could not record device session for ${args.userId}: ` +
        `${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

/**
 * Has this session been explicitly revoked?
 *
 * An exact terminal row revokes one tracked device. A logout-all sentinel also
 * revokes an absent/untracked session when its JWT was issued at or before the
 * cutoff. In the absence of either signal, a missing row remains no-opinion so
 * pre-existing sessions survive deployment and a newly minted token can sign
 * in after logout-all.
 */
export async function isSessionRevoked(
  prisma: PrismaService,
  userId: string,
  sessionId: string | null,
  issuedAtSeconds?: number,
  tenantId?: string | null,
): Promise<boolean> {
  if (!sessionId && issuedAtSeconds === undefined) return false;
  const cutoffTokens = [
    ALL_SESSIONS_REVOKED_TOKEN,
    ...(tenantId ? [allSessionsRevokedToken(tenantId)] : []),
  ];
  const keptToken = sessionId ? keptSessionToken(sessionId) : null;
  const rows = await prisma.user_sessions.findMany({
    // prisma-scan-allow-unbounded: one user's exact session token plus logout-all sentinel is bounded.
    where: {
      user_id: userId,
      OR: [
        ...(sessionId ? [{ session_token: sessionId }] : []),
        {
          session_token: {
            in: keptToken ? [...cutoffTokens, keptToken] : cutoffTokens,
          },
        },
      ],
    },
    select: { session_token: true, is_active: true, ended_at: true },
  });
  const exactIsTerminal = rows.some(
    (row) =>
      row.session_token === sessionId &&
      (row.is_active === false || row.ended_at !== null),
  );
  if (exactIsTerminal) {
    return true;
  }

  const issuedAtMs =
    typeof issuedAtSeconds === 'number' && Number.isFinite(issuedAtSeconds)
      ? issuedAtSeconds * 1000
      : null;
  // A password change kept this session: it survives exactly the cutoffs
  // written in that change (same instant), never an earlier or later one.
  const keptAt = rows
    .find((row) => keptToken !== null && row.session_token === keptToken)
    ?.ended_at?.getTime();
  return rows.some((row) => {
    if (!cutoffTokens.includes(row.session_token) || !row.ended_at) {
      return false;
    }
    if (keptAt !== undefined && keptAt === row.ended_at.getTime()) return false;
    // A token without iat cannot prove it was minted after logout-all.
    return (
      issuedAtMs === null ||
      sessionAuthenticatedAtOrBeforeCutoff(issuedAtMs, row.ended_at.getTime())
    );
  });
}

/** Upsert one inactive marker row at `now` under its per-key lock. */
async function writeTerminalMarker(
  tx: SessionStore,
  userId: string,
  token: string,
  tenantId: string | null,
  now: Date,
): Promise<void> {
  await lockSessionKey(tx, userId, token);
  const refreshed = await tx.user_sessions.updateMany({
    where: { user_id: userId, session_token: token },
    data: { expires_at: now, is_active: false, ended_at: now, updated_at: now },
  });
  if (refreshed.count > 0) return;
  await tx.user_sessions.create({
    data: {
      user_id: userId,
      tenant_id: tenantId,
      session_token: token,
      expires_at: now,
      is_active: false,
      ended_at: now,
      updated_at: now,
    },
  });
}

/**
 * Revoke both tracked and previously unseen sessions.
 *
 * The terminal sentinel is a per-user cutoff. Supabase JWT `iat` lets the
 * strategy reject any older bearer token while allowing a genuinely new sign
 * in after the cutoff. When a PrismaService is supplied both writes run in one
 * transaction; transaction clients reuse their caller's transaction.
 */
export async function revokeAllUserSessions(
  prisma: SessionStore,
  userId: string,
  options: {
    tenantId?: string;
    now?: Date;
    transactionClient?: boolean;
    /** ADR-012 F18: who ended the sessions, for each native-bound one. */
    custodyActor: NativeSessionEndActor;
    /** Password change by the signed-in user: that one session survives. */
    keep?: KeptSession | null;
  },
): Promise<{ count: number }> {
  const now = options.now ?? new Date();
  const cutoffToken = allSessionsRevokedToken(options.tenantId);
  const keep = options.keep ?? null;
  const write = async (tx: SessionStore) => {
    const result = await tx.user_sessions.updateMany({
      where: {
        user_id: userId,
        ...(options.tenantId ? { tenant_id: options.tenantId } : {}),
        session_token: keep
          ? { notIn: [ALL_SESSIONS_REVOKED_TOKEN, keep.sessionToken] }
          : { not: ALL_SESSIONS_REVOKED_TOKEN },
        is_active: true,
      },
      data: { is_active: false, ended_at: now, updated_at: now },
    });
    await recordNativeSessionEnds(tx, {
      userId,
      tenantId: options.tenantId || undefined,
      endedAt: now,
      actor: options.custodyActor,
    });
    const tenantId = options.tenantId ?? null;
    await writeTerminalMarker(tx, userId, cutoffToken, tenantId, now);
    if (keep)
      await writeTerminalMarker(
        tx,
        userId,
        keptSessionToken(keep.sessionToken),
        null,
        now,
      );
    // Feature 42 FR-015/016/017: the portal BFF sessions of the same scope
    // are revoked in this transaction; a BFF failure rolls everything back.
    await revokeBffSessionsForScope(
      tx,
      userId,
      options.tenantId,
      keep?.bffSessionId ?? null,
    );
    return result;
  };

  if (!options.transactionClient && typeof prisma.$transaction === 'function') {
    return prisma.$transaction((tx) => write(tx));
  }
  return write(prisma);
}

/**
 * Everything the self-service login hook records for one successful sign-in:
 * the login_attempts row (which anchors the lockout window and populates the
 * security console), the device-session row, and the SG-2 auth audit event.
 *
 * Lives here rather than in the controller so the HTTP layer stays a thin
 * adapter and stays under the 150-line controller cap.
 */
export async function recordSuccessfulLogin(
  deps: {
    prisma: PrismaService;
    logger: Logger;
    security: Pick<SecurityService, 'recordLoginAttempt' | 'logSecurityEvent'>;
  },
  args: {
    userId: string;
    tenantId?: string;
    ip: string;
    userAgent: string | null;
    sessionId?: string | null;
    exp?: number;
  },
): Promise<void> {
  const { prisma, logger, security } = deps;
  const { userId, tenantId, ip } = args;

  await security.recordLoginAttempt(userId, ip, true, tenantId);

  await recordUserSession(prisma, logger, {
    userId,
    tenantId: tenantId || null,
    payload: { session_id: args.sessionId, exp: args.exp },
    ip,
    userAgent: args.userAgent,
  });

  // Tenant audit events require a tenant; global actors still record their login/session.
  if (!tenantId) return;

  // Swallow audit failures so a logging hiccup never blocks the session.
  try {
    await security.logSecurityEvent({
      tenant_id: tenantId,
      user_id: userId,
      event_type: 'login_success',
      severity: 'low',
      description: 'User logged in successfully',
      ip_address: ip,
    });
  } catch (error) {
    logger.warn(
      `recordLogin audit event failed for ${userId}: ` +
        `${error instanceof Error ? error.message : String(error)}`,
    );
  }
}
