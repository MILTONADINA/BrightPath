import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { type AuthenticatedRequest } from '../authenticated-request.interface';
import { type DutyRuleActor, type DutyRuleScope } from './duty-rules.types';

/** Request-derived actor and scope shared by both duty-rule controllers. */
export const DUTY_RULE_WRITE_LIMIT = { long: { limit: 20, ttl: 60_000 } };
export const DUTY_RULE_REFUSED = {
  status: 403,
  description: 'ACCESS.AUTHORITY.DENIED',
};
export const DUTY_RULE_CONFLICT = {
  status: 409,
  description: 'STALE_VERSION or reused intent',
};

const DENIED = { code: ErrorCode.ACCESS_AUTHORITY_DENIED };

export function dutyRuleActorOf(req: AuthenticatedRequest): DutyRuleActor {
  const user = req.user;
  if (!user?.sub) throw new ForbiddenException(DENIED);
  return {
    principalId: user.sub,
    sessionId: user.sessionId ?? null,
    impersonated: Boolean(user.actorSub || user.impersonationSessionId),
  };
}

/** The tenant comes from the verified session, never from the request body. */
export function dutyRuleSchoolOf(
  req: AuthenticatedRequest,
  organizationId: string,
): DutyRuleScope {
  const tenantId = req.user?.tenant_id;
  if (!tenantId) throw new ForbiddenException(DENIED);
  return { kind: 'SCHOOL', tenantId, organizationId };
}
