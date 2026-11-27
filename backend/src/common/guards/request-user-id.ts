import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

/**
 * The authenticated principal's id. A missing identity is a 401, never an empty
 * string handed to a query (which would surface as a 500 or, worse, match a row
 * with an empty user id).
 */
export function requireRequestUserId(req: {
  user?: { sub?: string } | null;
}): string {
  const sub = req.user?.sub;
  if (!sub) throw new UnauthorizedException('Authentication required');
  return sub;
}

/**
 * The authenticated principal's tenant. A caller with no tenant is refused
 * before any service call: `''` must never reach Prisma (service_role).
 */
export function requireRequestTenantId(req: {
  user?: { tenant_id?: string | null } | null;
}): string {
  const tenantId = req.user?.tenant_id;
  if (!tenantId) throw new ForbiddenException('Tenant context required');
  return tenantId;
}
