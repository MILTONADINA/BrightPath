import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 42 FR-016 (BP-SESSION-REVOKE-001) / ADR-012 F10: end every provider
 * (GoTrue) session of one identity, including native sessions the backend
 * never recorded.
 *
 * Native logout revokes ONE session at the provider with that session's own
 * access token (NativeOnlineProviderRevoker, `POST /auth/v1/logout`). GoTrue's
 * logout is bound to the caller's JWT (auth-js `GoTrueAdminApi.signOut(jwt,
 * scope)`) and the admin API has no route that signs out another identity,
 * while BrightPath never holds a native token, so a recovery cannot call it.
 * GoTrue's own global logout deletes the identity's `auth.sessions` rows; the
 * refresh tokens and AMR claims of those sessions are deleted with them
 * (ON DELETE CASCADE), so no refresh can mint a token again. The GDPR erasure
 * path already ends provider sessions this way (gdpr-identity-erasure.helper).
 *
 * This only narrows access. A failure throws; callers that cannot roll back
 * rely on the cutoff on the session's authentication time
 * (sessionAuthenticatedAtSeconds) to keep refusing the older sessions.
 *
 * `keepSessionId`: a password change by the signed-in user keeps the provider
 * session that made it (the verified `session_id` claim); every other one
 * ends. Recovery and a change imposed on another identity keep none.
 */
export async function endAllProviderSessions(
  db: Pick<PrismaService, '$executeRaw'>,
  userId: string,
  keepSessionId: string | null = null,
): Promise<number> {
  if (keepSessionId)
    return db.$executeRaw(
      Prisma.sql`DELETE FROM auth.sessions WHERE user_id = ${userId}::uuid AND id <> ${keepSessionId}::uuid`,
    );
  return db.$executeRaw(
    Prisma.sql`DELETE FROM auth.sessions WHERE user_id = ${userId}::uuid`,
  );
}
