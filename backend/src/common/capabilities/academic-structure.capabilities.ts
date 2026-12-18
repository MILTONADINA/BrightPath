/**
 * BPA-ACADEMIC-STRUCTURE (feature 02) FR-007 (BP-RELEASE-AC-001): capability vocabulary and
 * proposed catalogue operation ids for the assessment policy and definition surface.
 *
 * - Capabilities name WHAT an operation does. They are not role labels and role rank never
 *   creates one (INV-AUTHZ-001).
 * - Grants are DENY BY DEFAULT. OWNER-GRANT-001 is undecided, so no role receives a new grant
 *   here: ACADEMIC_STRUCTURE_CAPABILITY_GRANTS is empty for every capability, and the only
 *   authority that still applies is the pre-existing ACADEMIC_POLICY_ROLES /
 *   ACADEMIC_DEFINE_ROLES checks on each route plus the live-assignment checks.
 * - Operation ids are WORKING ids; LB-09 assigns the final catalogue_operation_id values.
 * - Admission in a deployment is the signed ADR-007 manifest (INV-AUTHZ-190). Two deny-only
 *   terms still refuse there: the register cells of each row
 *   (academic/academic-structure-applicability.ts) while any is PENDING, and the reviewed
 *   LB-07-ACADEMIC code lock below. No environment variable can admit an operation.
 */

export const ACADEMIC_STRUCTURE_CAPABILITIES = [
  'academic_structure.policy.publish',
  'academic_structure.policy.supersede',
  'academic_structure.policy.read',
  'academic_structure.definition.define',
  'academic_structure.definition.change',
  'academic_structure.definition.read',
  'academic_structure.definition.preview',
] as const;

export type AcademicStructureCapability =
  (typeof ACADEMIC_STRUCTURE_CAPABILITIES)[number];

/** Deny by default: no role holds any of these capabilities until OWNER-GRANT-001 is decided. */
export const ACADEMIC_STRUCTURE_CAPABILITY_GRANTS: Readonly<
  Record<AcademicStructureCapability, readonly string[]>
> = Object.freeze({
  'academic_structure.policy.publish': [],
  'academic_structure.policy.supersede': [],
  'academic_structure.policy.read': [],
  'academic_structure.definition.define': [],
  'academic_structure.definition.change': [],
  'academic_structure.definition.read': [],
  'academic_structure.definition.preview': [],
});

/** Proposed catalogue operation id -> the capability it exercises (working ids, LB-09). */
export const ACADEMIC_CATALOGUE_OPERATIONS = Object.freeze({
  'academic.assessment_policy.publish': 'academic_structure.policy.publish',
  'academic.assessment_policy.supersede': 'academic_structure.policy.supersede',
  'academic.assessment_policy.list': 'academic_structure.policy.read',
  'academic.assessment_policy.get': 'academic_structure.policy.read',
  'academic.assessment_definition.define':
    'academic_structure.definition.define',
  'academic.assessment_definition.change':
    'academic_structure.definition.change',
  'academic.assessment_definition.list': 'academic_structure.definition.read',
  'academic.assessment_definition.versions':
    'academic_structure.definition.read',
  'academic.assessment_definition.preview':
    'academic_structure.definition.preview',
  'academic.assessment_assignment.list_mine':
    'academic_structure.definition.read',
  'academic.assessment_assignment.list_holders':
    'academic_structure.definition.read',
  'academic.assessment_assignment.list_school':
    'academic_structure.definition.read',
} as const satisfies Record<string, AcademicStructureCapability>);

export type AcademicCatalogueOperationId =
  keyof typeof ACADEMIC_CATALOGUE_OPERATIONS;

export function isAcademicCatalogueOperationId(
  value: unknown,
): value is AcademicCatalogueOperationId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(ACADEMIC_CATALOGUE_OPERATIONS, value)
  );
}

/**
 * LB-07-ACADEMIC code lock (reviewed, deny-only): operations FIRST_SCHOOL_PORTAL_V1 may run in a
 * release-restricted runtime. EMPTY until the school's written assessment policy (LB-07-ACADEMIC)
 * is supplied. It never admits on its own: the signed manifest must also name the route
 * (INV-AUTHZ-190). Retiring this lock in favour of the manifest alone is a pending CTO decision;
 * changing the set is a reviewed code change.
 */
export const FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS: ReadonlySet<AcademicCatalogueOperationId> =
  new Set<AcademicCatalogueOperationId>();

/** The LB-07-ACADEMIC code-lock term (deny-only; INV-AUTHZ-190). */
export function academicCodeLockAdmits(
  operation: AcademicCatalogueOperationId,
  admitted: ReadonlySet<AcademicCatalogueOperationId> = FIRST_SCHOOL_PORTAL_V1_ADMITTED_ACADEMIC_OPERATIONS,
): boolean {
  return admitted.has(operation);
}
