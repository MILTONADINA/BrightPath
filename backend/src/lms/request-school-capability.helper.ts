/**
 * Feature 30 FR-072 for an LMS port that is handed only ids: the answer is the
 * one reader's, for the request's own person. An impersonated request, a
 * question about anyone else, or no signed-in request holds nothing. The ports
 * carry no session factor, so a capability that needs one refuses with step-up.
 */
import {
  holdsCapability,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';
import { isImpersonatedRequest } from '../common/request-identity';

export type SignedRequest = Parameters<typeof isImpersonatedRequest>[0] & {
  user?: { sub?: string | null; tenant_id?: string | null };
};

export function holdsForRequestActor(
  request: SignedRequest,
  client: CapabilityHoldingClient,
  asked: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    capability: string;
  },
): Promise<boolean> {
  if (
    isImpersonatedRequest(request) ||
    request.user?.sub !== asked.actorId ||
    request.user.tenant_id !== asked.tenantId
  )
    return Promise.resolve(false);
  return holdsCapability(
    asked.tenantId,
    asked.organizationId,
    asked.capability,
    asked.actorId,
    new Date(),
    client,
  );
}
