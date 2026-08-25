import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R78 (HIGH — cross-tenant disclosure): username → account-email resolution for
 * the UNAUTHENTICATED login flow.
 *
 * `user_identity` is per-tenant and its only uniqueness is
 * UNIQUE(tenant_id, canonical_username), so the SAME username legitimately
 * exists in several tenants. The previous query was
 * `WHERE username = $1 LIMIT 1` with no tenant predicate and no ORDER BY, so an
 * unauthenticated caller received whichever tenant's row the planner happened to
 * emit first. That both disclosed another school's user email (PII — and a
 * platform-wide username-enumeration oracle) and BROKE login for every
 * duplicate-name user, whose client then authenticated (and could send a
 * password reset) against the WRONG tenant's account.
 *
 * These endpoints run BEFORE login, so there is no tenant context to scope by.
 * The safe contract is therefore: resolve ONLY when the username is globally
 * unambiguous. Read up to 2 rows; if more than one tenant claims the name, fail
 * closed and return null rather than guessing — those users sign in with their
 * email address instead.
 *
 * Matching is on `canonical_username` (the column the UNIQUE index and the
 * setUsername write path both use), not the raw case-sensitive `username`.
 */
export async function resolveUniqueUserEmail(
  prisma: PrismaService,
  logger: Logger,
  rawUsername: string,
  context: string,
  tenantId: string,
): Promise<string | null> {
  try {
    const rows = await prisma.$queryRaw<Array<{ email: string }>>`
      SELECT u.email FROM user_identity ui
      JOIN auth.users u ON ui.user_id = u.id
      WHERE ui.canonical_username = ${String(rawUsername ?? '').toLowerCase()}
        AND ui.tenant_id = ${tenantId}::uuid
      LIMIT 1
    `;
    if (rows.length !== 1) return null;
    return rows[0]?.email ?? null;
  } catch (error) {
    logger.error(`${context} failed`, (error as Error)?.message || error);
    throw new ServiceUnavailableException(
      'Username resolution is temporarily unavailable',
    );
  }
}
