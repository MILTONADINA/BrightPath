import { Prisma } from '@prisma/client';
import { UnauthorizedException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ProviderSessionLiveness } from './bearer-pre-scope-revocation.helper';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const PROVIDER_SESSION_WAIT_MS = 1000;
type ProviderSessionDatabase = Pick<PrismaService, '$queryRaw'>;
const adapters = new WeakMap<
  ProviderSessionDatabase,
  ProviderSessionLiveness
>();

/** SEC-059: auth.sessions is provider-owned; this adapter only reads it.
 * The verified JWT supplies both predicates, never a caller-selected tenant.
 * FR-015 prohibits positive liveness caches: both stores are read per request.
 */
export function productionProviderSessionLiveness(
  prisma: ProviderSessionDatabase,
): ProviderSessionLiveness | undefined {
  if (process.env.NODE_ENV !== 'production') return undefined;
  const existing = adapters.get(prisma);
  if (existing) return existing;
  const adapter: ProviderSessionLiveness = {
    async check(userId, sessionId) {
      if (!UUID.test(userId) || !sessionId || !UUID.test(sessionId))
        return 'REVOKED';

      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const rows = await Promise.race([
          prisma.$queryRaw<Array<{ not_after: Date | null }>>(Prisma.sql`
            SELECT not_after FROM auth.sessions
            WHERE user_id = ${userId}::uuid AND id = ${sessionId}::uuid
            LIMIT 1
          `),
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(
              () => reject(new Error('Provider session check unavailable')),
              PROVIDER_SESSION_WAIT_MS,
            );
          }),
        ]);
        if (rows.length !== 1) return 'REVOKED';
        const expires = rows[0].not_after?.getTime() ?? Infinity;
        if (expires <= Date.now()) return 'REVOKED';
        return 'LIVE';
      } finally {
        clearTimeout(timer);
      }
    },
  };
  adapters.set(prisma, adapter);
  return adapter;
}

/** Global guards can build scope before Passport runs; guard that entry too. */
export async function assertProductionProviderSessionLiveBeforeScope(
  prisma: ProviderSessionDatabase,
  userId: string,
  sessionId: string | null,
): Promise<void> {
  let state;
  try {
    state = await productionProviderSessionLiveness(prisma)?.check(
      userId,
      sessionId,
    );
  } catch {
    throw new UnauthorizedException(
      'Unable to verify account. Please try again later.',
    );
  }
  if (state === 'REVOKED')
    throw new UnauthorizedException(
      'This session has been signed out. Please sign in again.',
    );
}
