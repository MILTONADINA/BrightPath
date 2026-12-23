import type { Request } from 'express';
import { readSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { isRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  capabilityNotGranted,
  provenNoEffect,
} from './learner-membership-errors.helper';
import type { ProgressionPolicyActor } from './progression-policy-contract';

/**
 * Who is acting on the school's progression policy: the verified session's own
 * person, in the leaf school the server resolved for this request. Nothing the
 * caller sends selects the tenant or school. An impersonated session, a session
 * without a school and a snapshot of another person are refused.
 */
export function policyActor(
  request: Pick<Request, 'user'>,
): ProgressionPolicyActor {
  const user = request.user;
  const tenantId = requireTenantId(user?.tenant_id);
  const actorId = requireActorId(user?.sub);
  const impersonated =
    !user ||
    ('actorSub' in user && !!user.actorSub) ||
    ('impersonationSessionId' in user && !!user.impersonationSessionId);
  const snapshot = readSnapshot(request);
  if (
    impersonated ||
    !isRequestSnapshot(snapshot) ||
    snapshot.subjectId !== actorId ||
    snapshot.principalTenantId !== tenantId ||
    !snapshot.leafSchoolId
  )
    throw provenNoEffect(capabilityNotGranted());
  return { tenantId, organizationId: snapshot.leafSchoolId, actorId };
}
