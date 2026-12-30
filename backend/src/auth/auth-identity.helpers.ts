import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import { isMissingRelationError } from './applied-schema-fallback.helper';
import { recordSessionReauthOnUserSession } from './session-reauth-session-store.helper';

/**
 * INV-SEC-061: a re-auth proof is recorded for the caller, so a path subject
 * naming anyone else is refused rather than reported as success.
 */
export function assertReauthSubject(
  callerSub: string | undefined,
  pathUserId: string,
): void {
  if (callerSub && pathUserId !== callerSub) {
    throw new ForbiddenException(
      'Re-authentication is limited to your account',
    );
  }
}

/**
 * Identity-lookup / re-auth persistence helpers for AuthIdentityController.
 *
 * Extracted as free functions (typedef-DI: the controller injects its
 * PrismaService) to keep the controller under the 150-line god-file limit while
 * keeping the tenant-scoped raw SQL in one auditable place.
 *
 * SECURITY: every query here is scoped to a caller-supplied tenantId. None of
 * these helpers should ever be called with a tenant the caller does not own —
 * the controller derives tenantId strictly from the signed JWT (req.user).
 */

export interface IdentityRow {
  id: string;
  username: string;
  last_reauth_at: Date | null;
}

export interface IdentityByUsernameRow {
  id: string;
  user_id: string;
  username: string;
}

/**
 * Resolve a user_id -> identity, scoped to the caller's tenant. Returns null on
 * miss (no cross-tenant existence leak) or DB error.
 */
export async function findIdentityById(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<IdentityRow | null> {
  const rows = await prisma.$queryRaw<IdentityRow[]>`
    SELECT id, username, last_reauth_at FROM user_identity
    WHERE user_id = ${userId} AND tenant_id = ${tenantId}::uuid LIMIT 1
  `;
  return rows?.[0] || null;
}

/**
 * Resolve a username -> identity, scoped to the caller's tenant. Returns null
 * on miss or DB error.
 */
export async function findIdentityByUsername(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  username: string,
): Promise<IdentityByUsernameRow | null> {
  // auth-14: match the canonical (lower-case) username, the column the
  // uniqueness index and username/exists read; a case variant must still find it.
  const rows = await prisma.$queryRaw<IdentityByUsernameRow[]>`
    SELECT id, user_id, username FROM user_identity
    WHERE user_id = ${userId} AND canonical_username = ${username.toLowerCase()}
      AND tenant_id = ${tenantId}::uuid LIMIT 1
  `;
  return rows?.[0] || null;
}

/**
 * Update only the caller's identity row in the active tenant, or create it.
 *
 * user_identity has no unique constraint on user_id, so a user may have rows
 * in multiple tenants. Omitting tenant_id from the UPDATE renamed all of them
 * when the caller changed their username in just one tenant.
 */
export async function setIdentityUsername(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  username: string,
): Promise<void> {
  const canonicalUsername = username.toLowerCase();
  await prisma.$transaction(async (tx) => {
    // The applied schema has no UNIQUE(tenant_id,user_id). Serialize first
    // creation on a database advisory key so two different usernames cannot
    // both observe the logical identity as absent and insert duplicate rows.
    await tx.$executeRaw(Prisma.sql`
      SELECT pg_advisory_xact_lock(
        hashtext('brightpath-user-identity'),
        hashtext(${`${tenantId}:${userId}`})
      )
    `);
    const updated = await tx.$executeRaw`
      UPDATE user_identity SET username = ${username},
        canonical_username = ${canonicalUsername}, updated_at = NOW()
      WHERE user_id = ${userId} AND tenant_id = ${tenantId}::uuid`;
    if (updated === 0) {
      await tx.$executeRaw`
        INSERT INTO user_identity
          (user_id, username, canonical_username, tenant_id, created_at)
        VALUES
          (${userId}, ${username}, ${canonicalUsername}, ${tenantId}::uuid, NOW())`;
    }
  });
}

/**
 * Atomically consume the provider-authenticated timestamp for the caller and
 * tenant. The strict comparison makes a second use of the same proof a no-op.
 *
 * INV-CONTRACT-008: `session_reauth_proofs` exists only in the UNAPPLIED
 * 20260817012200 migration, so in production this INSERT gets 42P01, the
 * transaction aborts and the error escapes consumeFreshReauthProof — no
 * sensitive action gated on a fresh proof can complete. A missing relation is
 * deterministic, so it is answered by writing the same session-bound,
 * monotonic proof into APPLIED `user_sessions.device_info` instead. Any other
 * failure still propagates and the caller still fails closed.
 */
export async function recordReauth(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  sessionId: string,
  authenticatedAt: Date,
): Promise<number> {
  try {
    return await claimReauthProof(
      prisma,
      tenantId,
      userId,
      sessionId,
      authenticatedAt,
    );
  } catch (error) {
    if (!isMissingRelationError(error)) throw error;
    return recordSessionReauthOnUserSession(
      prisma,
      { tenantId, userId, sessionId },
      authenticatedAt,
    );
  }
}

function claimReauthProof(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  sessionId: string,
  authenticatedAt: Date,
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.$executeRaw`
      INSERT INTO public.session_reauth_proofs
        (tenant_id, user_id, session_id, authenticated_at, method)
      VALUES
        (${tenantId}::uuid, ${userId}::uuid, ${sessionId}, ${authenticatedAt}, 'password')
      ON CONFLICT (tenant_id, user_id, session_id) DO UPDATE
        SET authenticated_at = EXCLUDED.authenticated_at,
            method = EXCLUDED.method,
            updated_at = NOW()
        WHERE session_reauth_proofs.authenticated_at < EXCLUDED.authenticated_at
    `;
    if (claimed !== 1) return claimed;

    // Retain the account-level timestamp for display/legacy clients only. It is
    // never an authorization source; RecentReauthGuard reads the session proof.
    await tx.$executeRaw`
      UPDATE user_identity
      SET last_reauth_at = GREATEST(
        COALESCE(last_reauth_at, ${authenticatedAt}), ${authenticatedAt}
      ), updated_at = NOW()
      WHERE user_id = ${userId} AND tenant_id = ${tenantId}::uuid
    `;
    return claimed;
  });
}
