import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';

/** Tenant-global counters require authority from a tenant-wide role row. */
export function requireTenantWideBillingAuthority(
  req: RoleScopedRequest,
): string {
  const tenantId = req.user.tenant_id;
  if (!tenantId || req.organizationScope?.tenantWide !== true) {
    throw new ForbiddenException(
      'Tenant-wide billing authority is required for usage counters',
    );
  }
  return tenantId;
}
