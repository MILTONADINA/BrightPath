import {
  ROLE_CAPABILITIES,
  SCHOOL_ROLES,
  type RoleCapability,
} from '../auth/role-grants/first-school-role.catalogue';

/**
 * ADR-007 2a (amendment 2026-11-23, INV-AUTHZ-045): a signed LOCAL staging
 * manifest may name school capabilities for the feature-41 navigation
 * projection only. The set is the closed first-school school-role catalogue
 * intersected with the signed request; every other id is dropped. It never
 * admits an operation: the backend guards (SchoolCapabilityGuard live grants,
 * ReleaseAdmissionGuard) stay the only authority, and a release-restricted
 * runtime never resolves a staging manifest at all.
 */
export const SCHOOL_PROJECTION_CAPABILITIES: readonly RoleCapability[] =
  Object.freeze([
    ...new Set(SCHOOL_ROLES.flatMap((role) => ROLE_CAPABILITIES[role])),
  ]);

export const EMPTY_PROJECTION_ADMISSION: ReadonlySet<RoleCapability> =
  Object.freeze(new Set<RoleCapability>());

export function buildProjectionAdmission(
  requested: readonly string[],
): ReadonlySet<RoleCapability> {
  return Object.freeze(
    new Set(
      SCHOOL_PROJECTION_CAPABILITIES.filter((id) => requested.includes(id)),
    ),
  );
}
