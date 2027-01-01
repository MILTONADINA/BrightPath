import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import type { ConductActor } from './conduct-live-approver.helper';
import { findRecentSessionReauthProof } from '../../auth/session-reauth-proof.helper';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { PrismaService } from '../../prisma/prisma.service';

/** Identity and session proof are server-derived; the body never supplies them. */
export async function conductAuthorityActor(
  prisma: PrismaService,
  req: AuthenticatedRequest,
): Promise<ConductActor> {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const principalId = requireActorId(req.user?.sub);
  const proof = req.user.sessionId
    ? await findRecentSessionReauthProof(prisma, {
        tenantId,
        userId: principalId,
        sessionId: req.user.sessionId,
      })
    : null;
  return {
    tenantId,
    principalId,
    sessionId: req.user.sessionId ?? null,
    mfaVerified: proof !== null,
    impersonated: Boolean(req.user.actorSub || req.user.impersonationSessionId),
  };
}
