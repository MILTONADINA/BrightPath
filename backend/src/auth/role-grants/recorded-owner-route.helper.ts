import { SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { isImpersonatedRequest } from '../../common/request-identity';
import type { PrismaService } from '../../prisma/prisma.service';
import type { RoleScopedRequest } from '../roles.guard';
import { ownerRefusal } from './authority-source.rules.helper';
import { PrismaTenantOwnerRecords } from './tenant-owner-records.store';

export const RECORDED_TENANT_OWNER_ROUTE = 'recordedTenantOwnerRoute';

/**
 * Feature 30 FR-075a: the live recorded owner needs no role label on this route.
 * The route's capability check and its step-up still decide the act.
 */
export const AdmitsRecordedTenantOwner = () =>
  SetMetadata(RECORDED_TENANT_OWNER_ROUTE, true);

/**
 * Whether this request is the live recorded owner of its own tenant on a route
 * that declares it. When it is, the school scope is the owner's tenant: every
 * service still looks each school id up under that tenant.
 */
export async function admitRecordedTenantOwner(
  deps: { reflector: Reflector; prisma: PrismaService },
  context: ExecutionContext,
  request: RoleScopedRequest,
  principal: { userId: string; tenantId: string | undefined },
): Promise<boolean> {
  const declared = deps.reflector.getAllAndOverride<boolean>(
    RECORDED_TENANT_OWNER_ROUTE,
    [context.getHandler(), context.getClass()],
  );
  const { userId, tenantId } = principal;
  if (declared !== true || !tenantId || isImpersonatedRequest(request))
    return false;
  const record = await new PrismaTenantOwnerRecords(deps.prisma).ownerOf(
    tenantId,
  );
  // Given no step-up, the enforcement rule answers STEP_UP_REQUIRED only for a
  // live record of this person in this tenant.
  const refusal = ownerRefusal(record, null, {
    tenantId,
    personId: userId,
    capability: '',
    now: new Date(),
  });
  if (refusal !== 'STEP_UP_REQUIRED') return false;
  request.tenantId = tenantId;
  request.organizationScope = { tenantWide: true, organizationIds: [] };
  return true;
}
