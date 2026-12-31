import { ForbiddenException } from '@nestjs/common';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { isImpersonatedRequest } from '../common/request-identity';
import type { QualificationActor } from './qualifications/qualification-scope.helper';

const refused = (): never => {
  throw new ForbiddenException({ code: 'APPROVER_NOT_NAMED' });
};

/** Tenant, school and person come from the verified session, never the caller. */
export function qualificationActor(
  request: RoleScopedRequest,
): QualificationActor {
  const tenantId = request.user?.tenant_id;
  const userId = request.user?.sub;
  if (!tenantId || !userId || isImpersonatedRequest(request)) return refused();
  const snapshot = requireRequestSnapshot(request);
  if (
    snapshot.subjectId !== userId ||
    snapshot.principalTenantId !== tenantId ||
    !snapshot.leafSchoolId
  )
    return refused();
  return { tenantId, organizationId: snapshot.leafSchoolId, userId };
}
