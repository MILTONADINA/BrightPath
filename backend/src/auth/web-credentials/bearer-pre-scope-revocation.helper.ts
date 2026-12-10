import { UnauthorizedException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { productionProviderSessionLiveness } from './provider-session-liveness.helper';
import {
  isSessionRevoked,
  sessionAuthenticatedAtSeconds,
  sessionIdFromPayload,
} from '../session-tracking.helper';

/**
 * Feature 42 FR-003 / US-42.2: a revoked provider session is denied BEFORE any
 * business scope (profile, tenant, role, subscription) is resolved.
 *
 * Two independent signals, both consulted before scope:
 *  1. the durable local revocation record: the exact device session row and
 *     the identity-wide logout-all sentinel. The tenant-scoped sentinel needs
 *     the tenant, so it is still checked after profile resolution by the
 *     strategy (the existing call); this pre-scope check never weakens it.
 *  2. a provider-owned auth.sessions read, mandatory in production, with no
 *     cross-request positive cache and a one-second fail-closed wait bound.
 *     Non-production harnesses may inject an adapter. REVOKED always denies.
 */
export type ProviderSessionState = 'LIVE' | 'REVOKED' | 'UNKNOWN';

export interface ProviderSessionLiveness {
  check(
    userId: string,
    sessionId: string | null,
  ): Promise<ProviderSessionState>;
}

/** Sandbox/default adapter: no provider I/O, no live keys. */
export const DISABLED_PROVIDER_SESSION_LIVENESS: ProviderSessionLiveness =
  Object.freeze({ check: () => Promise.resolve('UNKNOWN' as const) });

/** The revocation answer of a snapshot already taken for this same request. */
export interface SameRequestRevocation {
  readonly subjectId: string;
  readonly sessionId: string | null;
  readonly sessionRevoked: boolean;
}

const revokedDenial = () =>
  new UnauthorizedException(
    'This session has been signed out. Please sign in again.',
  );

export async function assertBearerSessionLiveBeforeScope(
  prisma: PrismaService,
  payload: Record<string, unknown>,
  liveness: ProviderSessionLiveness = productionProviderSessionLiveness(
    prisma,
  ) ?? DISABLED_PROVIDER_SESSION_LIVENESS,
  sameRequest?: SameRequestRevocation,
): Promise<void> {
  const userId = typeof payload.sub === 'string' ? payload.sub : '';
  if (!userId)
    throw new UnauthorizedException('Invalid token: missing user ID');
  const sessionId = sessionIdFromPayload(payload);
  // FR-016: the session's authentication time, so a token refreshed after a
  // cutoff by a session older than it is still refused.
  const iat = sessionAuthenticatedAtSeconds(payload);
  let revoked: boolean;
  let provider: ProviderSessionState;
  try {
    // No tenant argument: only identity-wide and exact-session signals here.
    // SCALE-1 (INV-SCALE-001): when THIS request already took its snapshot for
    // this exact subject and session, its revocation read (identity-wide,
    // exact-session AND tenant cutoffs) is a superset of this one, so it is
    // reused instead of reading user_sessions twice in one request. Any other
    // case reads live state; nothing is reused across requests.
    revoked =
      sameRequest &&
      sameRequest.subjectId === userId &&
      sameRequest.sessionId === sessionId
        ? sameRequest.sessionRevoked
        : await isSessionRevoked(prisma, userId, sessionId, iat, null);
    provider = revoked ? 'UNKNOWN' : await liveness.check(userId, sessionId);
  } catch {
    // Fail closed without echoing storage or provider detail.
    throw new UnauthorizedException(
      'Unable to verify account. Please try again later.',
    );
  }
  if (revoked || provider === 'REVOKED') throw revokedDenial();
}
