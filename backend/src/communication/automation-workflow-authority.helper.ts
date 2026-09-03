import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';

/** Workflows have no organization key, so only a tenant-wide role may act. */
export interface TenantWideWorkflowAuthority {
  tenantId: string;
  userId: string;
}

export function tenantWideWorkflowActor(
  req: RoleScopedRequest,
): TenantWideWorkflowAuthority {
  assertTenantWideOrganizationScope(
    req.organizationScope,
    'Tenant-wide communication workflow authority is required',
  );
  const userId = req.user?.sub ?? req.user?.userId;
  const tenantId = req.user?.tenant_id;
  if (!userId || !tenantId) {
    throw new ForbiddenException('Workflow actor and tenant are required');
  }
  return { tenantId, userId };
}
