/**
 * BPB-INSTITUTION-MODEL (feature 62) setup capabilities: institution creation
 * (FR-004), taxonomy versions (FR-003), per-institution policy (FR-005) and the
 * operation-access probe (FR-003 / FR-021).
 *
 * Each capability names one exact catalogue operation. The operation ids are
 * PROPOSED working ids (LB-09 assigns the final catalogue ids); the requirement
 * row each operation belongs to is what the activation-applicability gate reads.
 *
 * Who holds them (CTO default 21, P5-44): append, read, publish and the access
 * probe are named school capabilities (school-capability.catalogue.ts) given by
 * the school's administrator; creating an institution is the recorded tenant
 * owner's school.create act. A role label never creates authority here.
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
