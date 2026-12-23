import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { isImpersonatedRequest } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import type { RoleScopedRequest } from '../roles.guard';
import { admitRecordedTenantOwner } from './recorded-owner-route.helper';
import { admitGuardian } from './guardian-route';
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
  if (isImpersonatedRequest(request)) return false;
  return (
    (await admitRecordedTenantOwner(deps, context, request, principal)) ||
    (await admitStaffByGrant(deps, context, request, principal)) ||
    (await admitGuardian(deps, context, request, principal))
  );
}
