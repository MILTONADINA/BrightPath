import { ForbiddenException } from '@nestjs/common';

type TenantRequest = { user: { tenant_id?: string } };

/** Diagnostic endpoints may never fall back to a service-role global scan. */
export function requireHealthAdminTenant(req: TenantRequest): string {
  const tenantId = req.user.tenant_id;
  if (!tenantId) {
    throw new ForbiddenException('Tenant context is required');
  }
  return tenantId;
}
