import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * Feature 42 FR-015 / FR-016 / FR-017 / US-42.7: durable revocation of every
 * BFF (portal cookie) session of one principal, in the caller's transaction.
 *
 * `public.bff_revoke_all(uuid)` (20260906020000_durable_bff_sessions) bumps the
 * principal epoch, moves ACTIVE/REFRESHING rows to REVOKED, erases ciphertext
 * and records an ALL_REVOKED event in one statement. Because the epoch is
 * durable, every disposable instance observes it at its next protected
 * boundary (BffSessionStore.load re-reads the row); no process cache is
 * trusted.
 *
 * The routine is probed first with `to_regprocedure` so a database where the
 * additive BFF migration is not applied (no BFF sessions can exist there) does
 * not abort the caller's transaction: that is NOT_INSTALLED, not success of a
 * revocation that never ran. Any other failure throws and rolls the caller
 * back, so suspension/exit never reports success with BFF sessions alive.
 *
 * Scope note: BFF principals are identity-scoped (bff_session_principals is
 * keyed by user_id), so this revokes the user's BFF sessions in every scope.
 * Revocation only narrows access; it never deletes principal history.
 */
export type BffRevocationOutcome = 'REVOKED' | 'NO_SESSIONS' | 'NOT_INSTALLED';

export class BffRevocationError extends Error {
  constructor() {
    super('BFF session revocation did not complete');
    this.name = 'BffRevocationError';
  }
}

export async function revokeAllBffSessionsInTransaction(
  tx: Pick<PrismaService, '$queryRaw'>,
  verifiedUserId: string,
): Promise<BffRevocationOutcome> {
  const probe = await tx.$queryRaw<Array<{ installed: boolean }>>(
    Prisma.sql`SELECT to_regprocedure('public.bff_revoke_all(uuid)') IS NOT NULL AS installed`,
  );
  if (!Array.isArray(probe) || probe[0]?.installed !== true)
    return 'NOT_INSTALLED';
  // Driven from the principal row: a user who never began a BFF login has no
  // principal and therefore no BFF session; calling the routine for them would
  // insert a principal (FK to auth.users) and could abort the caller's
  // transaction for an account without a provider identity.
  const rows = await tx.$queryRaw<Array<{ epoch: number }>>(
    Prisma.sql`SELECT public.bff_revoke_all(p.user_id) AS epoch
      FROM public.bff_session_principals p WHERE p.user_id = ${verifiedUserId}::uuid`,
  );
  if (Array.isArray(rows) && rows.length === 0) return 'NO_SESSIONS';
  if (
    !Array.isArray(rows) ||
    rows.length !== 1 ||
    !Number.isSafeInteger(rows[0]?.epoch) ||
    rows[0].epoch < 1
  ) {
    throw new BffRevocationError();
  }
  return 'REVOKED';
}

/**
 * Tenant-scoped revocation (a school/tenant actor narrowing one principal in
 * one tenant): revokes that principal's BFF sessions bound to `tenantId` and
 * any pre-tenant identity-scope session (which could otherwise select the
 * tenant later), never a session bound to another tenant. Same terminal
 * transition as bff_revoke_session (state REVOKED, ciphertext erased) with a
 * REVOKED event per session in the same statement.
 */
export async function revokeTenantBffSessionsInTransaction(
  tx: Pick<PrismaService, '$queryRaw' | '$executeRaw'>,
  verifiedUserId: string,
  tenantId: string,
): Promise<BffRevocationOutcome> {
  const probe = await tx.$queryRaw<Array<{ installed: boolean }>>(
    Prisma.sql`SELECT to_regclass('public.bff_sessions') IS NOT NULL AS installed`,
  );
  if (!Array.isArray(probe) || probe[0]?.installed !== true)
    return 'NOT_INSTALLED';
  await tx.$executeRaw(Prisma.sql`
    WITH revoked AS (
      UPDATE public.bff_sessions
         SET state = 'REVOKED', credential_envelope = NULL, refresh_attempt = NULL,
             refresh_deadline = NULL, terminal_at = clock_timestamp()
       WHERE user_id = ${verifiedUserId}::uuid
         AND state IN ('ACTIVE', 'REFRESHING')
         AND ((scope = 'tenant' AND tenant_id = ${tenantId}::uuid) OR scope = 'identity')
      RETURNING id, user_id
    )
    INSERT INTO public.bff_session_events(user_id, session_id, kind)
    SELECT user_id, id, 'REVOKED' FROM revoked`);
  return 'REVOKED';
}

/**
 * Password change by the signed-in user (feature 05: "users end other
 * sessions by changing the password"): every other BFF session of the
 * principal in the scope ends; the caller's own BFF session is kept. The same
 * terminal transition as revokeTenantBffSessionsInTransaction, without the
 * epoch bump that would end the caller too. A login attempt still in flight
 * cannot keep an older provider session alive: its token is refused by the
 * bearer cutoff written in the same transaction.
 */
export async function revokeOtherBffSessionsInTransaction(
  tx: Pick<PrismaService, '$queryRaw' | '$executeRaw'>,
  verifiedUserId: string,
  keepBffSessionId: string,
  tenantId?: string,
): Promise<BffRevocationOutcome> {
  const probe = await tx.$queryRaw<Array<{ installed: boolean }>>(
    Prisma.sql`SELECT to_regclass('public.bff_sessions') IS NOT NULL AS installed`,
  );
  if (!Array.isArray(probe) || probe[0]?.installed !== true)
    return 'NOT_INSTALLED';
  await tx.$executeRaw(Prisma.sql`
    WITH revoked AS (
      UPDATE public.bff_sessions
         SET state = 'REVOKED', credential_envelope = NULL, refresh_attempt = NULL,
             refresh_deadline = NULL, terminal_at = clock_timestamp()
       WHERE user_id = ${verifiedUserId}::uuid
         AND state IN ('ACTIVE', 'REFRESHING')
         AND id <> ${keepBffSessionId}::uuid
         AND (${tenantId ?? null}::uuid IS NULL
              OR (scope = 'tenant' AND tenant_id = ${tenantId ?? null}::uuid)
              OR scope = 'identity')
      RETURNING id, user_id
    )
    INSERT INTO public.bff_session_events(user_id, session_id, kind)
    SELECT user_id, id, 'REVOKED' FROM revoked`);
  return 'REVOKED';
}

/**
 * The single hook used by revokeAllUserSessions: identity-wide revocation when
 * no tenant is named, tenant-scoped otherwise; every other session but the
 * caller's when a password change keeps one. A transaction client without
 * raw query support (unit-test doubles only) cannot reach BFF storage.
 */
export async function revokeBffSessionsForScope(
  tx: Partial<Pick<PrismaService, '$queryRaw' | '$executeRaw'>>,
  verifiedUserId: string,
  tenantId?: string,
  keepBffSessionId: string | null = null,
): Promise<BffRevocationOutcome> {
  if (
    typeof tx.$queryRaw !== 'function' ||
    typeof tx.$executeRaw !== 'function'
  ) {
    return 'NOT_INSTALLED';
  }
  const client = tx as Pick<PrismaService, '$queryRaw' | '$executeRaw'>;
  if (keepBffSessionId)
    return revokeOtherBffSessionsInTransaction(
      client,
      verifiedUserId,
      keepBffSessionId,
      tenantId,
    );
  return tenantId
    ? revokeTenantBffSessionsInTransaction(client, verifiedUserId, tenantId)
    : revokeAllBffSessionsInTransaction(client, verifiedUserId);
}
