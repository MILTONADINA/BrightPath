import type { Request } from 'express';
import type { OwnerDashboardQueryDto } from './dto/owner-dashboard-query.dto';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';

/** Keep controller route binding compact without weakening actor-derived scope. */
export function ownerDashboardSchoolArgs(
  query: OwnerDashboardQueryDto,
  request?: Request,
) {
  return [
    requireTenantId(request?.user?.tenant_id),
    query.search,
    query.organizationId,
    requireActorId(request?.user?.sub),
  ] as const;
}
