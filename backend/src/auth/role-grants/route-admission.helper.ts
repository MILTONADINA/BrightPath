import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { isImpersonatedRequest } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import type { RoleScopedRequest } from '../roles.guard';
import { admitRecordedTenantOwner } from './recorded-owner-route.helper';
import { admitSchoolGrant } from './school-grant-route';
import { admitGuardian } from './guardian-route';
import { admitCohortHolder } from '../../common/school-holder-list-door';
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
  // Only a handler declaring AdmitsBySchoolGrant (FR-095); it refuses a support
  // session itself and leaves the role gate's refusal in place.
  if (await admitSchoolGrant(deps, context, request, principal)) return true;
  // Never admits a support session either; it answers it the route's refusal.
  if (await admitStaffByGrant(deps, context, request, principal)) return true;
  if (isImpersonatedRequest(request)) return false;
  // Declared cohort-capability reads only; never a support session.
  if (await admitCohortHolder(deps, context, request, principal)) return true;
  return admitGuardian(deps, context, request, principal);
}
