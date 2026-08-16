import { PrismaService } from '../prisma/prisma.service';
import { REAUTH_PROOF_CLOCK_SKEW_SECONDS } from './auth-reauth-proof.helper';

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

/** Return only a recent proof bound to this exact tenant, actor, and session. */
export async function findRecentSessionReauthProof(
  prisma: PrismaService,
  scope: SessionReauthScope,
  nowMs = Date.now(),
): Promise<RecentSessionReauthProof | null> {
  const proof = await prisma.session_reauth_proofs.findFirst({
    where: {
      tenant_id: scope.tenantId,
      user_id: scope.userId,
      session_id: scope.sessionId,
    },
    select: { authenticated_at: true, method: true },
  });
  if (!proof) return null;

  const ageMs = nowMs - proof.authenticated_at.getTime();
  const futureSkewMs = REAUTH_PROOF_CLOCK_SKEW_SECONDS * 1000;
  if (ageMs > REAUTH_FRESHNESS_WINDOW_MS || ageMs < -futureSkewMs) {
    return null;
  }
  return proof;
}
