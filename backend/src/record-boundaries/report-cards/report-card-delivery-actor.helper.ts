import type { RoleScopedRequest } from '../../auth/roles.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import type { DeliveryActor } from './report-card-delivery-governance.helper';

/** Shared `short` tier (SECURITY_SPEC 1.2): 5 per second. */
export const DELIVERY_WRITE_TIER = { short: { limit: 5, ttl: 1000 } };

/** Tenant and person from the session; the school is checked against scope. */
export function deliveryActorOf(
  req: RoleScopedRequest,
  schoolId: string,
): DeliveryActor {
  return {
    tenantId: requestTenantId(req),
    organizationId: schoolId,
    personId: requestActorId(req),
    scope: requestRoleScope(req),
  };
}
