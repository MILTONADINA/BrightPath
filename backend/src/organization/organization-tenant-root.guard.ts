import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';

/**
 * Tenant-root organization resources have no school discriminator. Only a
 * route-authorizing role row whose organization_id is NULL may reach them.
 */
@Injectable()
export class OrganizationTenantRootGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    assertTenantWideOrganizationScope(
      request.organizationScope,
      'Tenant-wide organization authority is required for this resource',
    );
    return true;
  }
}
