import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { SecurityService } from '../security/security.service';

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
  const raw = payload.session_id;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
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
    // No unique index on session_token, so update-then-create rather than
    // upsert. A repeat login on the same session refreshes it instead of
    // stacking duplicate rows in the user's device list.
    const updated = await prisma.user_sessions.updateMany({
      where: {
        user_id: args.userId,
        session_token: sessionId,
        is_active: true,
        ended_at: null,
      },
      data: {
        last_active_at: new Date(),
        expires_at: expiryFromPayload(args.payload),
        ip_address: args.ip,
        user_agent: args.userAgent,
        updated_at: new Date(),
      },
    });
    if (updated.count > 0) return;

    // A terminal row is a revocation tombstone. Never turn it back into an
    // active session, or a login-hook request racing with logout wins later.
    const existing = await prisma.user_sessions.findFirst({
      where: { user_id: args.userId, session_token: sessionId },
      select: { id: true },
    });
    if (existing) return;

    await prisma.user_sessions.create({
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
 * FAIL-OPEN ON ABSENCE, fail-closed only on an explicit revocation. A missing
 * row means "no opinion", not "revoked": sessions that predate this tracking,
 * and any client that never calls the login hook, must keep working. Only a row
 * that someone deliberately deactivated — sign-out-everywhere, lockout,
 * offboarding — rejects the token.
 */
export async function isSessionRevoked(
  prisma: PrismaService,
  userId: string,
  sessionId: string | null,
): Promise<boolean> {
  if (!sessionId) return false;
  const row = await prisma.user_sessions.findFirst({
    where: { user_id: userId, session_token: sessionId },
    select: { is_active: true, ended_at: true },
  });
  if (!row) return false;
  return row.is_active === false || row.ended_at !== null;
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
    tenantId: string;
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
