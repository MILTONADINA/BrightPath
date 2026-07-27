import { PrismaService } from '../prisma/prisma.service';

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
  const rows = await prisma.$queryRaw<IdentityByUsernameRow[]>`
    SELECT id, user_id, username FROM user_identity
    WHERE user_id = ${userId} AND username = ${username}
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
 * Stamp last_reauth_at = NOW() for the AUTHENTICATED caller only (never a
 * client-supplied id), scoped to their tenant. This is what makes the
 * "verified for 15 minutes" step-up control actually persist server-side.
 */
export async function recordReauth(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<void> {
  await prisma.$executeRaw`
    UPDATE user_identity SET last_reauth_at = NOW(), updated_at = NOW()
    WHERE user_id = ${userId} AND tenant_id = ${tenantId}::uuid
  `;
}
