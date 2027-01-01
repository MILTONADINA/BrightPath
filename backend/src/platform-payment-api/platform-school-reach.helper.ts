import type { RoleScopedRequest } from '../auth/roles.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { financeForbidden } from '../finance/finance-refusal';
import type { PlatformSchoolReach } from './platform-payment-api.ports';

/** The school predicate comes from the rows that authorized this route. */
export function reachOf(req: RoleScopedRequest): PlatformSchoolReach {
  // A support session holds no paying authority, on the owner path either.
  requestGrantPrincipalId(req);
  const tenantId = req.user?.tenant_id;
  if (!tenantId) throw financeForbidden('Tenant context is required');
  return {
    tenantId,
    tenantWide: req.organizationScope?.tenantWide === true,
    organizationIds: req.organizationScope?.organizationIds ?? [],
  };
}
