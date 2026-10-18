import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';

export function universityTestContext(
  tenantId = 'tenant-1',
  userId = 'user-1',
  role = 'admin',
  organizationId: string | null = null,
): UniversityAuthorizationContext {
  return {
    tenantId,
    userId,
    roleRows: [{ role, organization_id: organizationId }],
    organizationScope: {
      tenantWide: organizationId === null,
      organizationIds: organizationId === null ? [] : [organizationId],
    },
  };
}

export function universityTestRequest(
  tenantId = 'tenant-1',
  userId = 'user-1',
  role = 'admin',
  organizationId: string | null = null,
): RoleScopedRequest {
  return {
    user: { sub: userId, tenant_id: tenantId },
    userRoles: [role] as never,
    authorizedRoleRows: [{ role, organization_id: organizationId }],
  };
}
