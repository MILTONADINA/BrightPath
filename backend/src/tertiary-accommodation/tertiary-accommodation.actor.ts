import type { RoleScopedRequest } from '../auth/roles.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { requireTenantId } from '../common/require-tenant-id';

/** The acting principal and the schools where the needed capability is held. */
export interface AccommodationActor {
  tenantId: string;
  actorId: string;
  schools: string[];
}

/** Built after the capability guard has set the request's school scope. */
export function accommodationActor(req: RoleScopedRequest): AccommodationActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorId: requestGrantPrincipalId(req),
    schools: req.organizationScope?.organizationIds ?? [],
  };
}
