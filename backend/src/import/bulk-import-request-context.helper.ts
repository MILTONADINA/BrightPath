import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

export function importTenant(req: RoleScopedRequest): string {
  if (!req.tenantId) throw new ForbiddenException('Import tenant is required');
  return req.tenantId;
}

export function importScope(req: RoleScopedRequest): ActorOrganizationScope {
  if (!req.organizationScope) {
    throw new ForbiddenException('Import organization scope is required');
  }
  return req.organizationScope;
}
