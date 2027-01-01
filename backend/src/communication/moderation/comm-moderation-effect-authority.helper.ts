import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import type { ModerationAsk } from './comm-moderation-authority.helper';
import {
  requireModerationAuthority,
  type ModerationAuthorityClient,
} from './comm-moderation-decision.helper';

/**
 * features/feature-09 FR-024.b. The authority of a moderation write, asked in
 * the writing transaction after the case lock: the live grant, and the second
 * factor of this provider session as it stands now. The request's snapshot is
 * not proof, so a factor that ran out while the case was locked refuses.
 */
export function effectAuthority(
  grants: CommCapabilityGrantSource,
  ask: ModerationAsk,
  reportId: string,
  sessionId: string | null,
): (tx: Prisma.TransactionClient) => Promise<string> {
  return async (tx) => {
    const elevation = await loadSessionElevation(tx, ask.actorId, sessionId);
    return requireModerationAuthority(
      tx as unknown as ModerationAuthorityClient,
      grants,
      { ...ask, secondFactorVerified: elevation !== null },
      reportId,
    );
  };
}
