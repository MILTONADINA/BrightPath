import { ForbiddenException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * The schools SchoolCapabilityGuard admitted for this request: the leaf schools
 * of the caller's live grants. Fails closed; a request never names them.
 */
export function guardedSchools(
  scope: ActorOrganizationScope | undefined,
): string[] {
  if (!scope || scope.tenantWide || scope.organizationIds.length === 0) {
    throw new ForbiddenException(
      'The capability for this operation is not granted.',
    );
  }
  return [...scope.organizationIds];
}
