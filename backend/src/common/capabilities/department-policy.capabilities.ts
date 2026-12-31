/**
 * Feature 13 (BP-BLUEPRINT-0160-001, FR-002): the department.* capability
 * vocabulary for the school academic/administrative `/departments` module.
 *
 * The names are working labels (CAPABILITY-NAMES, decided 2026-10-09): LB-09
 * assigns the final domain.resource.action names with each
 * catalogue_operation_id. No name creates authority by itself.
 *
 * Grants are deny-by-default under OWNER-GRANT-001: a capability-gated
 * department route answers only a stored named school grant (Feature 30
 * FR-073) and otherwise refuses (DEPARTMENT_CAPABILITY_REQUIRED). A `HOD`, `PRINCIPAL` or
 * `ADMIN` label and a `hod_assignments` row are descriptive facts and never
 * satisfy a capability (O-13-3).
 */
export const DEPARTMENT_CAPABILITIES = [
  'department.read',
  'department.manage',
] as const;

export type DepartmentCapability = (typeof DEPARTMENT_CAPABILITIES)[number];

/**
 * The eight specialist department families of BLUEPRINT.md chapter 5, by their
 * candidate id. A family is a discovery input, not an operation: none of them
 * is reachable through the `/departments` module (FR-001, FR-004).
 */
export const DEPARTMENT_FAMILY_IDS = [
  'BP-DEPT-ACTIVITY-001',
  'BP-DEPT-BOARDING-001',
  'BP-DEPT-COUNSEL-001',
  'BP-DEPT-HEALTH-001',
  'BP-DEPT-ICT-001',
  'BP-DEPT-LIBRARY-001',
  'BP-DEPT-SECURITY-001',
  'BP-DEPT-TRANSPORT-001',
] as const;

export type DepartmentFamilyId = (typeof DEPARTMENT_FAMILY_IDS)[number];
