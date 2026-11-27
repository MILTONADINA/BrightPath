import type { RoleScopedRequest } from '../auth/roles.guard';
import { NO_BOARDING_ORGANIZATION_SCOPE } from './boarding-organization-scope.helper';

export type BoardingRequest = RoleScopedRequest;

/** RolesGuard always supplies this in production; direct invocations fail closed. */
export function boardingRequestScope(request: RoleScopedRequest) {
  return request.organizationScope ?? NO_BOARDING_ORGANIZATION_SCOPE;
}
