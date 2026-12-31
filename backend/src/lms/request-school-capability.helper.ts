/**
 * Feature 30 FR-072 for an LMS port that is handed only ids: the answer is the
 * one reader's, for the request's own person. An impersonated request, a
 * question about anyone else, or no signed-in request holds nothing. A port
 * that passes no session factor refuses, with step-up, a capability that needs
 * one.
 */
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import {
  holdsCapability,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';
import { ErrorCode } from '../common/errors/error-codes';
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
    /** Server evidence of this session only; absent means not proven. */
    secondFactorVerified?: boolean;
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
    asked.secondFactorVerified === true,
  );
}

/**
 * BM-053: a learner's own attempt routes refuse an impersonated session
 * themselves; submit has no capability port that would.
 */
@Injectable()
export class OwnActNotImpersonatedGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<SignedRequest>();
    if (!isImpersonatedRequest(request)) return true;
    throw new ForbiddenException({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  }
}
