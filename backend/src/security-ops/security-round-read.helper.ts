import { ForbiddenException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * PROVISIONAL: `security_rounds` records no school, so these lists could only
 * follow the officer's current school and carry an earlier school's rounds with
 * them. A caller held to one school reads none until a round's school is decided.
 */
export function refuseSchoolScopedRoundRead(
  scope: ActorOrganizationScope | undefined,
): void {
  if (scope && !scope.tenantWide)
    throw new ForbiddenException({ code: 'SECURITY_ROUND_SCHOOL_UNDECIDED' });
}
