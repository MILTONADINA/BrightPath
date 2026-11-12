import { UserRole } from '../../auth/roles.decorator';
import type { AppRole } from '../../auth/app-roles';

/**
 * BPB-INSTITUTION-MODEL (feature 62) setup capabilities: institution creation
 * (FR-004), taxonomy versions (FR-003), per-institution policy (FR-005) and the
 * operation-access probe (FR-003 / FR-021).
 *
 * Each capability names one exact catalogue operation. The operation ids are
 * PROPOSED working ids (LB-09 assigns the final catalogue ids); the requirement
 * row each operation belongs to is what the activation-applicability gate reads.
 *
 * Grants are DENY BY DEFAULT. OWNER-GRANT-001 (which roles hold which setup
 * capability) is undecided, so every grant list below is empty and the service
 * refuses the operation for every principal. A role label never creates
 * authority here: the grant list is the only input, and it is injected through
 * INSTITUTION_SETUP_GRANTS so an approved owner decision (or a test) supplies
 * it without editing authorization code.
 */
export const INSTITUTION_SETUP_CAPABILITIES = {
  CREATE: 'institution_model.institution.create',
  TAXONOMY_APPEND: 'institution_model.taxonomy_version.append',
  TAXONOMY_READ: 'institution_model.taxonomy_version.read',
  POLICY_PUBLISH: 'institution_model.policy_version.publish',
  POLICY_READ: 'institution_model.policy_version.read',
  POLICY_RESOLVE: 'institution_model.policy.resolve',
  OPERATION_ACCESS_READ: 'institution_model.operation_access.read',
} as const;

export type InstitutionSetupCapability =
  (typeof INSTITUTION_SETUP_CAPABILITIES)[keyof typeof INSTITUTION_SETUP_CAPABILITIES];

/** Requirement row (PRODUCT_REQUIREMENT_REGISTER.csv) each operation belongs to. */
export const INSTITUTION_SETUP_OPERATION_ROW: Readonly<
  Record<InstitutionSetupCapability, string>
> = {
  [INSTITUTION_SETUP_CAPABILITIES.CREATE]: 'BP-BLUEPRINT-0496-001',
  [INSTITUTION_SETUP_CAPABILITIES.TAXONOMY_APPEND]: 'BP-BLUEPRINT-0495-001',
  [INSTITUTION_SETUP_CAPABILITIES.TAXONOMY_READ]: 'BP-BLUEPRINT-0495-001',
  [INSTITUTION_SETUP_CAPABILITIES.POLICY_PUBLISH]: 'BP-BLUEPRINT-0497-001',
  [INSTITUTION_SETUP_CAPABILITIES.POLICY_READ]: 'BP-BLUEPRINT-0497-001',
  [INSTITUTION_SETUP_CAPABILITIES.POLICY_RESOLVE]: 'BP-BLUEPRINT-0497-001',
  [INSTITUTION_SETUP_CAPABILITIES.OPERATION_ACCESS_READ]:
    'BP-BLUEPRINT-0495-001',
};

/** Capabilities that act on the tenant (no leaf exists yet), not on one leaf. */
export const TENANT_LEVEL_SETUP_CAPABILITIES: readonly InstitutionSetupCapability[] =
  [INSTITUTION_SETUP_CAPABILITIES.CREATE];

export type InstitutionSetupGrants = Readonly<
  Record<InstitutionSetupCapability, readonly AppRole[]>
>;

/** OWNER-GRANT-001 undecided: no role holds any setup capability. */
export const DEFAULT_INSTITUTION_SETUP_GRANTS: InstitutionSetupGrants = {
  [INSTITUTION_SETUP_CAPABILITIES.CREATE]: [],
  [INSTITUTION_SETUP_CAPABILITIES.TAXONOMY_APPEND]: [],
  [INSTITUTION_SETUP_CAPABILITIES.TAXONOMY_READ]: [],
  [INSTITUTION_SETUP_CAPABILITIES.POLICY_PUBLISH]: [],
  [INSTITUTION_SETUP_CAPABILITIES.POLICY_READ]: [],
  [INSTITUTION_SETUP_CAPABILITIES.POLICY_RESOLVE]: [],
  [INSTITUTION_SETUP_CAPABILITIES.OPERATION_ACCESS_READ]: [],
};

/** Nest injection token for the grant table. */
export const INSTITUTION_SETUP_GRANTS = Symbol('INSTITUTION_SETUP_GRANTS');

/**
 * Coarse route prefilter only (RolesGuard refuses an empty @Roles list). It is
 * NOT the grant: the service still requires the capability grant above, so
 * passing this list authorizes nothing by itself.
 */
export const INSTITUTION_SETUP_ROUTE_ROLES: readonly AppRole[] = [
  UserRole.OWNER,
  UserRole.SCHOOL_OWNER,
  UserRole.ORG_ADMIN,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
];

/** Roles granted a capability; an unknown capability grants nothing. */
export function rolesGrantedFor(
  grants: InstitutionSetupGrants,
  capability: InstitutionSetupCapability,
): readonly AppRole[] {
  return grants[capability] ?? [];
}
