import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { refuseResearchImpersonation } from './research-impersonation.helper';

/**
 * The person asking for a research screen list. The school comes from the
 * query and the named capability decides, so no role row is read.
 */
export function researchScreenCaller(req: RoleScopedRequest) {
  refuseResearchImpersonation(req, 'research_route');
  const tenantId = req.user?.tenant_id;
  const userId = req.user?.sub;
  if (!tenantId || !userId)
    throw new ForbiddenException('University authorization context is missing');
  return { tenantId, userId };
}
