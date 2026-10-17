import type { Request } from 'express';
import type { OwnerDashboardQueryDto } from './dto/owner-dashboard-query.dto';

/** Keep controller route binding compact without weakening actor-derived scope. */
export function ownerDashboardSchoolArgs(
  query: OwnerDashboardQueryDto,
  request?: Request,
) {
  return [
    request?.user?.tenant_id ?? '',
    query.search,
    query.organizationId,
    request?.user?.sub ?? '',
  ] as const;
}
