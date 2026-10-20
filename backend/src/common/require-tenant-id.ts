import { ForbiddenException } from '@nestjs/common';

/**
 * Fail closed when the caller carries no tenant: a missing tenant must never
 * be coerced to '' and forwarded to a service (Prisma runs as service_role).
 */
export function requireTenantId(tenantId: string | null | undefined): string {
  if (!tenantId) {
    throw new ForbiddenException('Tenant context required');
  }
  return tenantId;
}
