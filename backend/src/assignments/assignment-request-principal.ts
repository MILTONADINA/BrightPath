import { UnauthorizedException } from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/**
 * INV-SEC-027: fail closed on a missing principal. Tenant scope and the acting
 * user are derived from the verified JWT only (INV-SEC-004). An absent or empty
 * value must never reach the service as '' / undefined, where an undefined user
 * id would skip object-level ownership checks.
 */
export function requireAssignmentPrincipal(req: AuthenticatedRequest): {
  tenantId: string;
  userId: string;
} {
  const tenantId = req.user?.tenant_id;
  const userId = req.user?.sub;
  if (!tenantId || !userId) {
    throw new UnauthorizedException('Authenticated tenant principal required');
  }
  return { tenantId, userId };
}

/**
 * Fail closed when only the acting user is needed (the service resolves the
 * tenant from the profile). Never coerce an absent `sub` to ''.
 */
export function requireAssignmentUserId(req: AuthenticatedRequest): string {
  const userId = req.user?.sub;
  if (!userId) {
    throw new UnauthorizedException('Authenticated principal required');
  }
  return userId;
}
