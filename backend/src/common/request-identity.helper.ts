import { ForbiddenException } from '@nestjs/common';

/**
 * Fail closed when the caller carries no tenant: a missing tenant must never
 * be coerced to '' and forwarded to a service (Prisma runs as service_role).
 */
export function requireTenantId(tenantId: string | null | undefined): string {
  if (!tenantId) throw new ForbiddenException('Tenant context required');
  return tenantId;
}

/** Fail closed when the caller carries no user id (JWT `sub`). */
export function requireActorId(userId: string | null | undefined): string {
  if (!userId) throw new ForbiddenException('Actor identity required');
  return userId;
}

/** Tenant and actor of an authenticated request, failing closed on either. */
export function requireIdentity(
  user: { tenant_id?: string | null; sub?: string | null } | undefined,
): { tenantId: string; userId: string } {
  return {
    tenantId: requireTenantId(user?.tenant_id),
    userId: requireActorId(user?.sub),
  };
}
