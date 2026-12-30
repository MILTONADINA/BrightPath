import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { isImpersonatedRequest } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import type { RoleScopedRequest } from '../roles.guard';
import { admitRecordedTenantOwner } from './recorded-owner-route.helper';
import { admitGuardian } from './guardian-route';
import { admitStoredPlatformOperator } from './operator-grant-admission.helper';
import { admitStaffByGrant } from './staff-grant-route';

/**
 * The one place RolesGuard asks, at a role refusal, whether the route declares
 * another way in. A route that declares none is refused exactly as before; a
 * caller whose label authorises the route never reaches this. An impersonated
 * session is never admitted here (BM-100).
 */
export async function admitOnRoleRefusal(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  principal: { userId: string; tenantId: string | undefined },
): Promise<boolean> {
  if (
    !isImpersonatedRequest(request) &&
    (await admitRecordedTenantOwner(deps, context, request, principal))
  )
    return true;
  if (await admitStoredPlatformOperator(deps, context, request, principal))
    return true;
  // Never admits a support session either; it answers it the route's refusal.
  if (await admitStaffByGrant(deps, context, request, principal)) return true;
  if (isImpersonatedRequest(request)) return false;
  return admitGuardian(deps, context, request, principal);
}
