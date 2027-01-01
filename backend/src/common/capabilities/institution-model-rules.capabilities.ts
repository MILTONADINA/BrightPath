/**
 * Feature 62 (BP-BLUEPRINT-0498/0499/0500-001; FR-006, FR-007, FR-008): the
 * capability vocabulary for versioned accreditor vocabularies, regulator
 * authority versions, certification rule versions and curriculum rule versions.
 *
 * The names are working labels: LB-09 assigns the final domain.resource.action
 * names with each catalogue_operation_id. No name creates authority by itself.
 *
 * Grants are deny-by-default under OWNER-GRANT-001: only a stored grant admits
 * (institution-rules-stored-grants.ts, PROVISIONAL). A role label
 * (ADMIN, PRINCIPAL, TVET_PRINCIPAL, REGISTRAR ...), an office title or an
 * institution taxonomy never satisfies a capability (FR-021, ADR-006). Every
 * operation also stays behind the global ReleaseAdmissionGuard.
 */
export const INSTITUTION_RULES_CAPABILITIES = [
  'tvet.accreditor_vocabulary.read',
  'tvet.accreditor_vocabulary.version',
  'tvet.regulator_authority.read',
  'tvet.regulator_authority.version',
  'tvet.certification_rule.read',
  'tvet.certification_rule.version',
  'university.curriculum_rule.read',
  'university.curriculum_rule.version',
  'tvet.certification_decision.record',
] as const;

export type InstitutionRulesCapability =
  (typeof INSTITUTION_RULES_CAPABILITIES)[number];

/** One capability grant at one ADR-006 school leaf (OWNER-GRANT-001). */
export interface InstitutionRulesCapabilityGrant {
  capability: InstitutionRulesCapability;
  /** The ADR-006 leaf. `null` is never a wildcard and grants nothing. */
  organization_id: string | null;
}

/** What the verified request proves beyond tenant and actor. */
export interface InstitutionRulesGrantRequest {
  /** The one capability the route needs. */
  required: InstitutionRulesCapability;
  secondFactorVerified: boolean;
  impersonated: boolean;
}

/**
 * Where grants come from: the stored role-grant reader (PROVISIONAL,
 * OWNER-GRANT-001). An unbound source refuses every route.
 */
export interface InstitutionRulesCapabilityGrantSource {
  grantsFor(
    tenantId: string,
    actorUserId: string,
    request?: InstitutionRulesGrantRequest,
    /** The one capability the route needs. */
    required?: InstitutionRulesCapability,
  ): Promise<readonly InstitutionRulesCapabilityGrant[]>;
}

/** DI token for the grant source. */
export const INSTITUTION_RULES_CAPABILITY_GRANTS =
  'INSTITUTION_RULES_CAPABILITY_GRANTS';
