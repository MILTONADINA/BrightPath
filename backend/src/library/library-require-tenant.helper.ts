import { ForbiddenException } from '@nestjs/common';

/** Refuse tenantless legacy circulation before reaching a service-role query. */
export function requireLibraryTenantId(
  tenantId: string | null | undefined,
): string {
  if (!tenantId) {
    throw new ForbiddenException('Tenant context required');
  }
  return tenantId;
}
