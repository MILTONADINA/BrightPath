import { ForbiddenException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * The one school a feature 63 write is recorded against. A caller with
 * tenant-wide authority or with several school rows has no single leaf, so the
 * request is refused rather than guessing a school (ADR-006, FR-011).
 */
export function analyticsLeafOrganizationId(
  scope: ActorOrganizationScope,
): string {
  if (scope.tenantWide || scope.organizationIds.length !== 1) {
    throw new ForbiddenException({ code: 'ANALYTICS.LEAF_REQUIRED' });
  }
  return scope.organizationIds[0];
}
