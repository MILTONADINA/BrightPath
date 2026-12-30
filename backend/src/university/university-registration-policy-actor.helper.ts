import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { isImpersonatedRequest } from '../common/request-identity';
import {
  policyAuthorityRefused,
  type PolicyActor,
} from './registration-policies/policy-authority.helper';

/**
 * Tenant, school and person come from the verified session's one snapshot.
 * Nothing the caller sends selects them; an impersonated session, a session
 * without a school and a snapshot of another person are refused.
 */
export function registrationPolicyActor(
  request: RoleScopedRequest,
): PolicyActor {
  const tenantId = request.user?.tenant_id;
  const userId = request.user?.sub;
  if (!tenantId || !userId || isImpersonatedRequest(request))
    policyAuthorityRefused();
  const snapshot = requireRequestSnapshot(request);
  if (
    snapshot.subjectId !== userId ||
    snapshot.principalTenantId !== tenantId ||
    !snapshot.leafSchoolId
  )
    policyAuthorityRefused();
  return {
    tenantId,
    organizationId: snapshot.leafSchoolId,
    userId,
    secondFactorVerified: snapshot.mfa.sessionProven === true,
    impersonated: false,
  };
}
