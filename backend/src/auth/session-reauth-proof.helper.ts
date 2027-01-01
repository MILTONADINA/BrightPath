import { PrismaService } from '../prisma/prisma.service';
import { REAUTH_PROOF_CLOCK_SKEW_SECONDS } from './auth-reauth-proof.helper';
import { isMissingRelationError } from './applied-schema-fallback.helper';
import { findSessionReauthOnUserSession } from './session-reauth-session-store.helper';

type ProofReader = Pick<
  PrismaService,
  'session_reauth_proofs' | 'user_sessions'
>;

/** Matches the established portal step-up window. */
export const REAUTH_FRESHNESS_WINDOW_MS = 15 * 60 * 1000;

export interface SessionReauthScope {
  tenantId: string;
  userId: string;
  sessionId: string;
}

export interface RecentSessionReauthProof {
  authenticated_at: Date;
  method: string;
}

/**
 * Return only a recent proof bound to this exact tenant, actor, and session.
 *
 * INV-CONTRACT-008: `session_reauth_proofs` is created only by the UNAPPLIED
 * 20260817012200 migration, so this delegate raises P2021 in production.
 * RecentReauthGuard has no catch, so every re-auth-gated route (role
 * assignment/revocation among them) answered 500 instead of the intended clean
 * 401. A missing relation is deterministic and is answered from the APPLIED
 * `user_sessions.device_info` store; anything else still propagates.
 */
export async function findRecentSessionReauthProof(
  prisma: ProofReader,
  scope: SessionReauthScope,
  nowMs = Date.now(),
): Promise<RecentSessionReauthProof | null> {
  const proof = await readSessionReauthProof(prisma, scope);
  if (!proof) return null;

  const ageMs = nowMs - proof.authenticated_at.getTime();
  const futureSkewMs = REAUTH_PROOF_CLOCK_SKEW_SECONDS * 1000;
  if (ageMs > REAUTH_FRESHNESS_WINDOW_MS || ageMs < -futureSkewMs) {
    return null;
  }
  return proof;
}

async function readSessionReauthProof(
  prisma: ProofReader,
  scope: SessionReauthScope,
): Promise<RecentSessionReauthProof | null> {
  try {
    return await prisma.session_reauth_proofs.findFirst({
      where: {
        tenant_id: scope.tenantId,
        user_id: scope.userId,
        session_id: scope.sessionId,
      },
      select: { authenticated_at: true, method: true },
    });
  } catch (error) {
    if (!isMissingRelationError(error)) throw error;
    return findSessionReauthOnUserSession(prisma, scope);
  }
}
