import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';

/** RolesGuard always supplies this; direct calls fail closed if it did not run. */
export function labRequestScope(req: RoleScopedRequest) {
  if (!req.organizationScope) {
    throw new ForbiddenException('Lab organization scope is unavailable');
  }
  return req.organizationScope;
}
