/**
 * feature-17 (BPA-EMPLOYMENT-RELATIONSHIPS) capability vocabulary.
 *
 * Capabilities are the only authority for these operations (RBAC.md): a role
 * label, rank or wildcard never grants one. The grant model is OWNER-GRANT-001,
 * which is undecided, so the grant table below is EMPTY and every capability
 * is denied by default. No release profile admits any of the five rows
 * (Release Status: "Not listed: disabled"), so the admitted-operation set is
 * empty too (FR-005 / BP-RELEASE-AC-001).
 */

export const EMPLOYMENT_CAPABILITIES = {
  EMPLOYMENT_CREATE: 'hr.employment.create',
  EMPLOYMENT_VERSION: 'hr.employment.version',
  EMPLOYMENT_READ: 'hr.employment.read',
  EXIT_SCHEDULE: 'hr.exit.schedule',
  LINKAGE_VERIFY: 'hr.linkage.verify',
  /**
   * Reviewer read of recorded linkages and possible-duplicate signals
   * (US-17.4, FR-015). A read only: it can never create a link or merge.
   */
  LINKAGE_READ: 'hr.linkage.read',
} as const;

/**
 * One purpose partition per sensitive class (FR-009, Data Model Requirements
 * `hr_partition_*`). Leave, time and payroll are named by FR-009 but have no
 * partition table in this feature: leave lives in the existing leave module,
 * time and payroll are out of scope (no payroll route exists here).
 */
export const STAFF_DATA_PARTITIONS = [
  'contact',
  'identity',
  'safeguarding',
  'qualifications',
  'health',
  'conduct',
  'performance',
  'compensation',
  'bank_tax',
] as const;

export type StaffDataPartition = (typeof STAFF_DATA_PARTITIONS)[number];

/** Classes a manager-facing projection may never carry (FR-014, SC-003). */
export const MANAGER_FORBIDDEN_PARTITIONS: ReadonlySet<StaffDataPartition> =
  new Set<StaffDataPartition>([
    'identity',
    'safeguarding',
    'health',
    'conduct',
    'performance',
    'compensation',
    'bank_tax',
  ]);

export function partitionReadCapability(
  partition: StaffDataPartition,
): `hr.partition.${StaffDataPartition}.read` {
  return `hr.partition.${partition}.read`;
}

export type EmploymentCapability =
  | (typeof EMPLOYMENT_CAPABILITIES)[keyof typeof EMPLOYMENT_CAPABILITIES]
  | ReturnType<typeof partitionReadCapability>;

/**
 * Role -> capability grants. EMPTY by design: OWNER-GRANT-001 is undecided and
 * grants are deny-by-default. Adding an entry here is an owner decision, never
 * a code default.
 */
export const EMPLOYMENT_CAPABILITY_GRANTS: ReadonlyMap<
  string,
  ReadonlySet<EmploymentCapability>
> = new Map();

/** Operations the active release profile admits for this feature: none. */
export const EMPLOYMENT_ADMITTED_OPERATIONS: ReadonlySet<string> = new Set();

export const EMPLOYMENT_OPERATIONS = {
  CREATE: 'employment.create',
  VERSION: 'employment.version',
  READ: 'employment.read',
  LIST: 'employment.list',
  PARTITION_READ: 'employment.partition.read',
  EXIT_SCHEDULE: 'employment.exit.schedule',
  EXIT_CANCEL: 'employment.exit.cancel',
  LINKAGE_RECORD: 'employment.linkage.record',
  LINKAGE_LIST: 'employment.linkage.list',
  DUPLICATE_SIGNALS: 'employment.linkage.duplicate_signals',
} as const;

/** True only when some held role carries an explicit grant for the capability. */
export function employmentCapabilityGranted(
  capability: EmploymentCapability,
  heldRoles: readonly string[],
  grants: ReadonlyMap<
    string,
    ReadonlySet<EmploymentCapability>
  > = EMPLOYMENT_CAPABILITY_GRANTS,
): boolean {
  return heldRoles.some((role) => grants.get(role)?.has(capability) === true);
}
