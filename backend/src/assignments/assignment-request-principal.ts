import { UnauthorizedException } from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

/**
 * Fail closed on a missing principal (INV-VERIFY-003): tenant scope and the
 * acting user are derived from the verified JWT only. An absent or empty value
 * must never reach the service as '' / undefined, where an undefined user id
 * skips object-level ownership checks.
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
