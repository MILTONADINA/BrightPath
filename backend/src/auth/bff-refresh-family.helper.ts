import { Prisma } from '@prisma/client';
import { UnauthorizedException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { preprincipalUnavailable } from '../common/guards/preprincipal-unavailable.helper';
import type { BffSessionCrypto } from './bff-session-crypto.helper';
import type { BffRefreshClaim } from './bff-session.store';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Distinguish an ended family from a losing claim that must not clear its winner. */
export class BffRefreshReuseException extends UnauthorizedException {
  constructor() {
    super('BFF session is unavailable');
  }
}

/** This is authenticated server custody, not a caller's unverified bearer.
 * Its JWT was validated before storage; its envelope binds the subject/session.
 * Parsing here does not grant authority or require the old JWT to be unexpired.
 */
function custodyProviderSession(claim: BffRefreshClaim): string | null {
  try {
    const payload: unknown = JSON.parse(
      Buffer.from(
        claim.credentials.accessToken.split('.')[1],
        'base64url',
      ).toString('utf8'),
    );
    if (
      payload &&
      typeof payload === 'object' &&
      'sub' in payload &&
      payload.sub === claim.binding.userId &&
      'session_id' in payload &&
      typeof payload.session_id === 'string' &&
      UUID.test(payload.session_id)
    )
      return payload.session_id;
  } catch {
    /* Malformed custody cannot identify a provider family. */
  }
  return null;
}

/** INV-SEC-235: consumption commits before the single provider exchange.
 * The database fences the BFF family, ends the exact provider family (also
 * when its JWT has expired), and reuses the existing typed revocation writer.
 */
export class BffRefreshFamilyFence {
  constructor(
    private readonly db: Pick<PrismaService, '$queryRaw'>,
    private readonly crypto: BffSessionCrypto,
    private readonly providerSignOut?: (
      accessToken: string,
      userId: string,
    ) => Promise<void>,
  ) {}

  async consume(claim: BffRefreshClaim): Promise<void> {
    const { binding, credentials, attemptId } = claim;
    const hashes = this.crypto.digestRefreshToken(
      credentials.refreshToken,
      binding,
    );
    let rows: Array<{ ok: boolean }>;
    try {
      rows = await this.db.$queryRaw<Array<{ ok: boolean }>>(Prisma.sql`
        SELECT public.bff_consume_refresh(${binding.sessionId}::uuid, ${binding.userId}::uuid,
          ${attemptId}::uuid, ${binding.generation}::integer,
          ${hashes}::text[], ${custodyProviderSession(claim)}::uuid) AS ok`);
    } catch {
      // The claimed custody stays non-authenticating on outage/ambiguity.
      throw preprincipalUnavailable('session_store_unavailable');
    }
    if (
      !Array.isArray(rows) ||
      rows.length !== 1 ||
      typeof rows[0]?.ok !== 'boolean'
    )
      throw preprincipalUnavailable('session_store_unavailable');
    if (rows[0].ok) return;
    // Same endpoint as GoTrueAdminApi.signOut(jwt, 'local'). Database revocation
    // is already committed, so expired JWT/session-not-found cannot undo it.
    await this.providerSignOut?.(credentials.accessToken, binding.userId).catch(
      () => undefined,
    );
    throw new BffRefreshReuseException();
  }
}
