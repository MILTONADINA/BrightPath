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

/**
 * Fail closed when the caller carries no subject: an actor must never be
 * coerced to '' and recorded as the author of a durable transport write.
 */
export function requireActorId(sub: string | null | undefined): string {
  if (!sub) {
    throw new ForbiddenException('Authenticated user required');
  }
  return sub;
}
