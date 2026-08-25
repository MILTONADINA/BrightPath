import { SetMetadata } from '@nestjs/common';

export const RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY =
  'relationship-authorized-organization-params';

/**
 * Defers only the named route parameters from RolesGuard's generic
 * organization-role check to a relationship-aware assertion in the handler.
 * Query, body, header, and every other route parameter remain guard-enforced.
 */
export const RelationshipAuthorizedOrganizationParams = (
  ...parameterNames: string[]
) =>
  SetMetadata(RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY, parameterNames);
